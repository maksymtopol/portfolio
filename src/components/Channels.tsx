import { useSite } from '../i18n';
import { EMAIL, GITHUB, TELEGRAM } from '../site';

export function Channels() {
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
    </ul>
  );
}
