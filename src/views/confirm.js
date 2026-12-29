import { appShell, esc, icon } from './layout.js';

// One confirm page for every delete in the product. It names the record, says
// what would be lost, and refuses to offer the button when something else
// points at the record: a delete that silently cascades takes data with it that
// the person never agreed to lose.
export function confirmDeletePage({ t, path, user, record, refs = [], blockedReason = '', listHref, action }) {
  const blocked = refs.length > 0 || Boolean(blockedReason);
  const refList = refs
    .map((r) => `<li><b>${esc(r.label)}</b> <span class="cell-muted">${esc(r.detail)}</span></li>`)
    .join('');

  const content = `
  <section class="card confirm-card">
    <div class="card-head"><h3>${t('del.title')}</h3><span class="muted">${t('del.one.step')}</span></div>
    <div class="confirm-body">
      <div class="confirm-record">
        <span class="confirm-icon">${icon('trash', 20)}</span>
        <div><b>${esc(record.label)}</b><small>${esc(record.detail || '')}</small></div>
      </div>
      ${
        blocked
          ? `<div class="confirm-block">
              <b>${t(blockedReason ? 'del.guard.title' : 'del.blocked.title')}</b>
              ${
                blockedReason
                  ? `<p>${esc(blockedReason)}</p>`
                  : `<p>${esc(t('del.blocked.body', { count: refs.length }))}</p><ul class="confirm-refs">${refList}</ul>`
              }
            </div>`
          : `<p class="confirm-warn">${t('del.warn')}</p>`
      }
      <div class="confirm-actions">
        <a class="btn btn-outline" href="${esc(listHref)}">${t('del.cancel')}</a>
        ${
          blocked
            ? ''
            : `<form method="post" action="${esc(action)}">
                 <button class="btn btn-danger" type="submit">${t('del.confirm')}</button>
               </form>`
        }
      </div>
    </div>
  </section>`;

  return appShell({ t, path, user, title: t('del.title'), subtitle: record.label, active: listHref.split('?')[0], content });
}
