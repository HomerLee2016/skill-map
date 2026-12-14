import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const STEPS = [
  {
    image: '/help/workspace-menu.png',
    alt: 'The workspace menu open under the top bar, with Browse from local at the bottom',
    title: '1. Open a folder from your computer',
    text: 'Click the workspace button in the top bar (it says "Select Local Workspace" until you pick one), then choose "Browse from local" and pick a folder. Chrome or Edge on a computer is needed.',
  },
  {
    image: '/help/sidebar-tools.png',
    alt: 'The Lessons sidebar header with collapse all, expand all, assign and add folder icons',
    title: '2. Organise lessons and tests',
    text: 'Inside your folder, keep Markdown lessons in "lessons", YAML tests in "tests" and roadmaps in "roadmaps". In the sidebar, the double arrows collapse or expand every folder, ⤵ assigns an item to a folder and + adds a folder.',
  },
  {
    image: null,
    alt: '',
    title: '3. Edit and keep your progress',
    text: 'With a folder open (or when signed in), use Add lesson, Add test and the pencil and bin icons. Changes save straight away. Without a folder or login, import the Demo copy or a zip from the Sharing hub: it is stored in this browser and can be edited.',
  },
];

/** One quiet banner in the Lessons and Tests sidebars; opens a short picture tutorial. Desktop only. */
export function LocalWorkspaceHelp() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button type="button" className="workspace-help-banner" onClick={() => setOpen(true)}>
        <span aria-hidden="true">ⓘ</span> How to manage a local workspace
      </button>
      {open ? createPortal(
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="How to manage a local workspace">
          <div className="modal-dialog help-dialog">
            <div className="help-dialog-head">
              <h3 className="modal-title">How to manage a local workspace</h3>
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close" title="Close">✕</button>
            </div>
            <div className="help-steps">
              {STEPS.map((step) => (
                <section key={step.title} className="help-step">
                  <h4>{step.title}</h4>
                  <p>{step.text}</p>
                  {step.image ? <img src={step.image} alt={step.alt} loading="lazy" /> : null}
                </section>
              ))}
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
