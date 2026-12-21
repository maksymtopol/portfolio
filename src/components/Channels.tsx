import { useSite } from '../i18n';
import { EMAIL, GITHUB, LINKEDIN, TELEGRAM, UPWORK } from '../site';

// profiles: also list LinkedIn and Upwork (contact page only)
export function Channels({ profiles = false }: { profiles?: boolean }) {
  const { t } = useSite();
  return (
    <ul className="channels">
      <li>
        <a className="channel" href={`mailto:${EMAIL}`}>
          <span className="mono channel__label">{t('contact.emailLabel')}</span>
          <span className="channel__value">{EMAIL}</span>
        </a>
      </li>
      <li>
        <a className="channel" href={GITHUB} target="_blank" rel="noopener noreferrer">
          <span className="mono channel__label">github</span>
          <span className="channel__value">@maksymtopol</span>
        </a>
      </li>
      <li>
        <a className="channel" href={TELEGRAM} target="_blank" rel="noopener noreferrer">
          <span className="mono channel__label">telegram</span>
          <span className="channel__value">@maksymtopol</span>
        </a>
      </li>
      {profiles && (
        <>
          <li>
            <a className="channel" href={LINKEDIN} target="_blank" rel="noopener noreferrer">
              <span className="mono channel__label">linkedin</span>
              <span className="channel__value">Maksym Topol</span>
            </a>
          </li>
          <li>
            <a className="channel" href={UPWORK} target="_blank" rel="noopener noreferrer">
              <span className="mono channel__label">upwork</span>
              <span className="channel__value">Maksym T.</span>
            </a>
          </li>
        </>
      )}
    </ul>
  );
}
