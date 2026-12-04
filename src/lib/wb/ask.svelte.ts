// A Workbench replacement for window.confirm(): same one-line call, but the
// question opens as a <Dialog> with the footer keys, and the page waits for it.
//
//   if (!(await ask({ title: 'Delete this log?', body: '…', confirm: 'Delete', danger: true }))) return;
//
// <Asker/> is mounted once in the root layout and draws whichever question is open.

export interface AskOptions {
	title: string;
	body: string;
	/** The button that says yes, e.g. "Delete" or "Archive". */
	confirm: string;
	/** The button (and Esc) that says no. */
	cancel?: string;
	/** Destructive: the yes button is drawn as danger and "no" is the default. */
	danger?: boolean;
}

interface Pending extends AskOptions {
	resolve: (yes: boolean) => void;
}

class AskState {
	current = $state<Pending | null>(null);

	ask(options: AskOptions): Promise<boolean> {
		// A second question while one is open answers the first with "no".
		this.current?.resolve(false);
		return new Promise((resolve) => {
			this.current = { ...options, resolve };
		});
	}

	answer(yes: boolean) {
		const pending = this.current;
		this.current = null;
		pending?.resolve(yes);
	}
}

export const asker = new AskState();
export const ask = (options: AskOptions) => asker.ask(options);
