/**
 * Toasts: short confirmations ("Log saved") that appear top-right and go away.
 *
 *   import { toast } from '$lib/wb';
 *   toast.show('Log saved');
 *   toast.show('Could not save', { alarm: true });
 *
 * <Toaster> (mounted once in the layout) renders whatever is in `toast.items`.
 */

export interface ToastItem {
	id: number;
	message: string;
	alarm: boolean;
}

class ToastStore {
	items = $state<ToastItem[]>([]);
	#next = 0;

	show(message: string, { alarm = false, ms = 3200 }: { alarm?: boolean; ms?: number } = {}) {
		const id = ++this.#next;
		this.items.push({ id, message, alarm });
		setTimeout(() => this.dismiss(id), ms);
		return id;
	}

	dismiss(id: number) {
		this.items = this.items.filter((t) => t.id !== id);
	}
}

export const toast = new ToastStore();
