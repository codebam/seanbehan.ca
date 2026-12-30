/**
 * Collapsible contents on small screens.
 *
 * The fold is native: the summary toggles the details' `open` state, and the
 * stylesheet shows the list whenever `open` is set, so a blocked or failed
 * script cannot leave a summary that toggles nothing. Without JS the
 * server-rendered open list stays as written. This script closes the details on
 * small screens and keeps the `.expanded` marker in step.
 */

const details = document.querySelector<HTMLDetailsElement>('[data-toc]');
const summary = details?.querySelector('summary');

if (details && summary) {
	const media = window.matchMedia ? window.matchMedia('(min-width: 48rem)') : null;
	const sync = () => details.classList.toggle('expanded', details.open);
	details.addEventListener('toggle', sync);

	// The server keeps the list open for no-JS readers. Close the native details
	// on small screens too, so assistive technology agrees with the CSS fold.
	if (media && !media.matches) details.open = false;
	sync();

	if (media) {
		media.addEventListener('change', (event) => {
			details.open = event.matches;
			sync();
		});
	}
}

export {};
