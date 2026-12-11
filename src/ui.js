import icon0 from 'lucide/icons/file-text.svg?raw';
import icon1 from 'lucide/icons/scan-line.svg?raw';
import icon2 from 'lucide/icons/qr-code.svg?raw';
import icon3 from 'lucide/icons/type.svg?raw';
import icon4 from 'lucide/icons/file-up.svg?raw';
import icon5 from 'lucide/icons/undo-2.svg?raw';
import icon6 from 'lucide/icons/chevron-left.svg?raw';
import icon7 from 'lucide/icons/chevron-right.svg?raw';
import icon8 from 'lucide/icons/minus.svg?raw';
import icon9 from 'lucide/icons/plus.svg?raw';
import icon10 from 'lucide/icons/maximize.svg?raw';
import icon11 from 'lucide/icons/check.svg?raw';
import icon12 from 'lucide/icons/lock-keyhole.svg?raw';
import icon13 from 'lucide/icons/log-out.svg?raw';
import icon14 from 'lucide/icons/link-2.svg?raw';
import icon15 from 'lucide/icons/download.svg?raw';
import icon16 from 'lucide/icons/x.svg?raw';
import icon17 from 'lucide/icons/copy.svg?raw';
import icon18 from 'lucide/icons/external-link.svg?raw';
import icon19 from 'lucide/icons/square-dashed.svg?raw';
import icon20 from 'lucide/icons/info.svg?raw';
import icon21 from 'lucide/icons/shield-check.svg?raw';
import noteIcon from 'lucide/icons/message-square-text.svg?raw';

const icons = {
'file-text': icon0,
'scan-line': icon1,
'qr-code': icon2,
'type': icon3,
'file-up': icon4,
'undo-2': icon5,
'chevron-left': icon6,
'chevron-right': icon7,
'minus': icon8,
'plus': icon9,
'maximize': icon10,
'check': icon11,
'lock-keyhole': icon12,
'log-out': icon13,
'link-2': icon14,
'download': icon15,
'x': icon16,
'copy': icon17,
'external-link': icon18,
'square-dashed': icon19,
'info': icon20,
'shield-check': icon21,
'message-square-text': noteIcon
};

export const icon = name => icons[name];
export const byId = id => document.getElementById(id);
export const brand = '<div class="brand"><span class="brand-mark" aria-hidden="true">' + icon('scan-line')
  + '</span><span>Permit<span class="brand-accent">Studio</span></span></div>';

export async function responseError(response, fallback) {
  const body = await response.json().catch(() => ({}));
  return typeof body.error === 'string' ? body.error : fallback;
}

export function status(node, message, error = false) {
  node.textContent = message;
  node.classList.toggle('error-text', error);
  node.hidden = !message;
}
