import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

if (typeof HTMLDialogElement !== 'undefined') {
  if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) {
        this.setAttribute('open', '');
      }
      const autoFocusTarget = this.querySelector<HTMLElement>('[autofocus]');
      autoFocusTarget?.focus();
    };
  }

  if (typeof HTMLDialogElement.prototype.close !== 'function') {
    HTMLDialogElement.prototype.close = function close(
      this: HTMLDialogElement,
      returnValue?: string,
    ) {
      if (!this.hasAttribute('open')) {
        return;
      }
      if (returnValue !== undefined) {
        this.returnValue = returnValue;
      }
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') {
      return;
    }
    const openDialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
    const topDialog = openDialogs[openDialogs.length - 1];
    if (!topDialog || topDialog.getAttribute('closedby') === 'none') {
      return;
    }
    const cancelEvent = new Event('cancel', { cancelable: true });
    topDialog.dispatchEvent(cancelEvent);
    if (!cancelEvent.defaultPrevented) {
      topDialog.close();
    }
  });
}

afterEach(() => {
  cleanup();
});
