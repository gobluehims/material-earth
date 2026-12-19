import { ArrowUpRight, Orbit } from "lucide-react";
import { Modal } from "./Dialogs";
import {
  CREATOR_NAME,
  COPYRIGHT_YEAR,
  LICENSE_NAME,
  REPO_URL,
  CONTACT_URL,
  UPDATES_URL,
} from "../credits";

export function CreditsDialog({
  onClose,
  onSources,
}: {
  onClose: () => void;
  onSources: () => void;
}) {
  const hasLinks = Boolean(CONTACT_URL || UPDATES_URL || REPO_URL);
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
          <dt>License</dt>
          <dd>
            {LICENSE_NAME} License for application source code; public-domain
            government data and third-party assets keep their own terms
          </dd>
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
      <section className="credits-studio" aria-label="Custom interactive builds">
        <h4>Open source · Custom interactive builds</h4>
        <p>
          Need a bespoke interactive 3D hardware cutaway, supply-chain globe, or
          EU Battery Passport visual interface for your team? Fixed-scope
          production builds are available directly from {CREATOR_NAME}.
        </p>
        {hasLinks && (
          <div className="credits-actions">
            {CONTACT_URL && (
              <a
                className="credits-cta"
                href={CONTACT_URL}
                target="_blank"
                rel="noreferrer"
              >
                Request a custom build <ArrowUpRight size={14} />
              </a>
            )}
            {UPDATES_URL && (
              <a href={UPDATES_URL} target="_blank" rel="noreferrer">
                Get the next breakdown <ArrowUpRight size={14} />
              </a>
            )}
            {REPO_URL && (
              <a href={REPO_URL} target="_blank" rel="noreferrer">
                Source on GitHub <ArrowUpRight size={14} />
              </a>
            )}
          </div>
        )}
      </section>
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
