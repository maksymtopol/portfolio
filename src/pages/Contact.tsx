import { useState, type FormEvent } from 'react';
import { Channels } from '../components/Channels';
import { Group, PageIntro } from '../components/Page';
import { useSite } from '../i18n';

const ENDPOINT = 'https://api.web3forms.com/submit';
// public form key: it only identifies the inbox the message goes to
const ACCESS_KEY = '24b0158c-19e1-4a1f-b471-6d22d795c91e';

type State = 'idle' | 'sending' | 'success' | 'error';

function ContactForm() {
  const { t } = useSite();
  const [state, setState] = useState<State>('idle');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    // honeypot: bots tick the hidden box, real users never see it
    if (body.get('botcheck')) return;

    setState('sending');
    try {
      const response = await fetch(ENDPOINT, { method: 'POST', headers: { Accept: 'application/json' }, body });
      const data = await response.json();
      if (data.success) {
        form.reset();
        setState('success');
      } else {
        setState('error');
      }
    } catch {
      setState('error');
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <input type="hidden" name="access_key" value={ACCESS_KEY} />
      <input type="hidden" name="subject" value="New message from your portfolio site" />
      <input type="hidden" name="from_name" value="Portfolio contact form" />
      <input type="checkbox" name="botcheck" className="form__hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      <label className="form__row">
        <span className="mono form__label">{t('contact.formNameLabel')}</span>
        <input className="form__field" type="text" name="name" placeholder={t('contact.formName')} autoComplete="name" required />
      </label>
      <label className="form__row">
        <span className="mono form__label">{t('contact.formEmailLabel')}</span>
        <input className="form__field" type="email" name="email" placeholder={t('contact.formEmail')} autoComplete="email" required />
      </label>
      <label className="form__row">
        <span className="mono form__label">{t('contact.formMessageLabel')}</span>
        <textarea className="form__field form__field--message" name="message" placeholder={t('contact.formMessage')} required />
      </label>

      <button type="submit" className="btn" disabled={state === 'sending'}>
        {t(state === 'sending' ? 'contact.formSending' : 'contact.formSend')}
      </button>
      <p className={`form__status form__status--${state}`} role="status" aria-live="polite">
        {state === 'success' && t('contact.formSuccess')}
        {state === 'error' && t('contact.formError')}
      </p>
    </form>
  );
}

export function Contact() {
  const { t } = useSite();
  return (
    <div className="page page--contact">
      <div className="contact">
        <div>
          <PageIntro eyebrow={t('contact.eyebrow')} title={t('contact.title')} lead={t('contact.lead')} />
          <Group index="01" title={t('contact.socialTitle')}>
            <Channels profiles />
          </Group>
        </div>
        <Group index="02" title={t('contact.formTitle')}>
          <ContactForm />
        </Group>
      </div>
    </div>
  );
}
