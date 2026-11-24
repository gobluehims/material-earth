import { ArrowUpRight, Orbit } from "lucide-react";
import { Modal } from "./Dialogs";
import { CREATOR_NAME, COPYRIGHT_YEAR } from "../credits";
export function CreditsDialog({
  onClose,
  onSources,
}: {
  onClose: () => void;
  onSources: () => void;
}) {
  return (
    <Modal title="Credits & sources" onClose={onClose}>
      <div className="credits-identity">
        <Orbit size={42} strokeWidth={1} />
        <h3>Material Earth</h3>
        <p>Explore the materials behind modern technology.</p>
      </div>
      <dl className="credits-list">
        <div>
          <dt>Creator</dt>
          <dd>{CREATOR_NAME}</dd>
        </div>
        <div>
          <dt>Implementation</dt>
          <dd>Built with Astra in Codex</dd>
        </div>
        <div>
          <dt>Scientific foundation</dt>
          <dd>
            USGS, DOE, NASA, research publications and engineering documentation
          </dd>
        </div>
        <div>
          <dt>Earth & cartography</dt>
          <dd>
            NASA Blue Marble imagery, via Bjørn Sandvik; Natural Earth country
            boundaries
          </dd>
        </div>
        <div>
          <dt>Interface tools</dt>
          <dd>React, Three.js, D3, Lucide and the open-source community</dd>
        </div>
      </dl>
      <p className="credits-copyright">
        © {COPYRIGHT_YEAR} {CREATOR_NAME} · Material Earth
      </p>
      <p className="credits-note">
        Government datasets, cited publications and third-party assets retain
        their respective public-domain status or license terms.
      </p>
      <button className="primary-button credits-sources" onClick={onSources}>
        See source inventory & reuse terms <ArrowUpRight size={15} />
      </button>
    </Modal>
  );
}
