import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { isSensitiveTable, sensitiveInsertTable } from './backup-d1.mjs';

const SCRIPT = fileURLToPath(new URL('./backup-d1.mjs', import.meta.url));

const sensitiveTables = [
	// Secret-bearing names that do not match the historical prefix patterns.
	'api_keys',
	'signing_keys',
	'plugin_settings',

	// Case variants must not bypass either the pattern or the explicit set.
	'API_KEYS',
	'Signing_Keys',
	'PLUGIN_SETTINGS',
	'_THE_PLUGIN_STATE',
	'_EMDASH_AUTHORIZATION_CODES',
	'_EMDASH_OAUTH_CLIENTS',

	// SQL identifier quoting is not part of the table's identity.
	'"api_keys"',
	'`signing_keys`',
	'[plugin_settings]',
	'"_EMDASH_AUTHORIZATION_CODES"',

	// A schema qualifier must not hide the final table identifier.
	'main.api_keys',
	'main."signing_keys"',
	'"main"."plugin_settings"',
	'`main`.`API_KEYS`',
	'main._THE_PLUGIN_STATE',

	// A telling word is still telling when embedded in a longer identifier.
	'legacy_api_keys_archive',
	'legacyapi_keysarchive',
	'backup_signing_keys_v2',
	'tenantplugin_settings_snapshot',
	'archive_the_plugin_state_v2'
];

for (const name of sensitiveTables) {
	test(`excludes sensitive table ${name}`, () => {
		assert.equal(isSensitiveTable(name), true);
	});
}

const contentTables = [
	'ec_posts',
	'ec_post_terms',
	'ec_terms',
	'pages',
	'media',
	'comments',
	'keyboard_shortcuts',
	'author_profiles',
	'plugin_manifest',
	'"ec_posts"',
	'main.ec_posts',
	'[ec_posts]'
];

for (const name of contentTables) {
	test(`includes ordinary content table ${name}`, () => {
		assert.equal(isSensitiveTable(name), false);
	});
}

test('the dump post-check applies the same predicate to every sensitive INSERT target', () => {
	for (const name of sensitiveTables) {
		assert.equal(
			sensitiveInsertTable(`INSERT INTO ${name} ("value") VALUES ('secret')`),
			name
		);
	}
});

test('the dump post-check permits ordinary INSERT targets and ignores other statements', () => {
	for (const name of contentTables) {
		assert.equal(
			sensitiveInsertTable(`INSERT INTO ${name} ("value") VALUES ('content')`),
			null
		);
	}
	assert.equal(sensitiveInsertTable('SELECT * FROM api_keys'), null);
	assert.equal(sensitiveInsertTable('-- INSERT INTO "api_keys" VALUES (\'comment\')'), null);
	assert.equal(
		sensitiveInsertTable('  insert into `SIGNING_KEYS` VALUES (\'secret\')'),
		'`SIGNING_KEYS`'
	);
});

test('--check-dump accepts clean stdin and rejects a leaked sensitive row', () => {
	const check = (input) =>
		spawnSync(process.execPath, [SCRIPT, '--check-dump'], { input, encoding: 'utf8' });

	const clean = check('INSERT INTO "ec_posts" ("id") VALUES (\'post-1\');\n');
	assert.equal(clean.status, 0, clean.stderr);

	const leaked = check(
		'INSERT INTO "legacyAPI_KEYSarchive" ("key") VALUES (\'bearer-value\');\n'
	);
	assert.notEqual(leaked.status, 0);
	assert.match(leaked.stderr, /excluded sensitive table\(s\) found in dump/);
	assert.doesNotMatch(leaked.stderr, /bearer-value/);
});
