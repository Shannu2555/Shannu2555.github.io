// Overlays that sit above the page: the rover's drive controls and the build sheet.
export function Overlays() {
  return (
    <>
      <div className="drive" data-drive="" hidden role="dialog" aria-modal="false" aria-labelledby="drive-title">
        {" "}
        <div className="drive__top">
          <p className="drive__title" id="drive-title">
            <span className="pulse" aria-hidden="true" />
            Driving the rover
          </p>
          <p className="drive__keys">
            <span className="drive__fine">W A S D or arrow keys</span>
            <span className="drive__touch">Drag the stick</span>
            {" "}
            · the suspension is solved live
          </p>
          <button className="button button--small" type="button" data-drive-exit="" data-magnetic="">
            <span className="button__label">Back to the page</span>
            <kbd className="button__key" aria-hidden="true">Esc</kbd>
          </button>
        </div>
        {" "}
        <p className="drive__readout" data-drive-readout="" aria-live="off" />
        {" "}
        <div className="drive__stick" data-drive-stick="" aria-hidden="true">
          <span className="drive__knob" data-drive-knob="" />
        </div>
        {" "}
      </div>
      <div className="sheet" data-sheet="" hidden role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        {" "}
        <div className="sheet__backdrop" data-sheet-close="" />
        {" "}
        <article className="sheet__card">
          <div className="sheet__media" data-sheet-media="" />
          <div className="sheet__text">
            <p className="sheet__meta" data-sheet-meta="" />
            <h3 className="sheet__title" id="sheet-title" data-sheet-title="" />
            <div className="sheet__body" data-sheet-body="" />
            <div className="sheet__nav">
              <button className="button button--small" type="button" data-sheet-prev="" data-magnetic="">
                <span className="button__icon" aria-hidden="true">
                  <svg className="icon icon--w">
                    <use href="#i-arrow-left" />
                  </svg>
                </span>
                <span className="button__label">Previous</span>
              </button>
              <button className="button button--small" type="button" data-sheet-next="" data-magnetic="">
                <span className="button__label">Next</span>
                <span className="button__icon" aria-hidden="true">
                  <svg className="icon icon--e">
                    <use href="#i-arrow-right" />
                  </svg>
                </span>
              </button>
            </div>
          </div>
          <button className="sheet__close" type="button" data-sheet-close="" aria-label="Close">
            <svg className="icon">
              <use href="#i-x" />
            </svg>
          </button>
        </article>
        {" "}
      </div>
    </>
  );
}
