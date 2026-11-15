import { useSite, type Key } from '../i18n';
import { getSession, type Status } from '../ml/session';

const LABEL: Record<Status, Key> = {
  training: 'run.training',
  paused: 'run.paused',
  done: 'run.done',
};

// status of the shared training run plus pause / retrain
export function RunControls({ status }: { status: Status }) {
  const { t } = useSite();
  return (
    <>
      <span className={`mono status status--${status}`}>{t(LABEL[status])}</span>
      <button type="button" className="ctl" disabled={status === 'done'} onClick={() => getSession().toggle()}>
        {t(status === 'paused' ? 'run.resume' : 'run.pause')}
      </button>
      <button type="button" className="ctl" onClick={() => getSession().retrain()}>
        {t('run.retrain')}
      </button>
    </>
  );
}
