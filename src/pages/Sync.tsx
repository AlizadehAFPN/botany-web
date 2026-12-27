import { useEffect, useState } from 'react';

import { Columns, Page } from '@/app/Page';
import { useNow } from '@/db/queries';
import styles from '@/features/settings/settings.module.css';
import { closeSession, revealCode, SyncError } from '@/features/sync/api';
import { formatSyncCode } from '@/features/sync/code';
import { useSyncStatusText } from '@/features/sync/status';
import { useConnected, useSyncStore } from '@/features/sync/store';
import { useSyncNow } from '@/features/sync/SyncButton';
import { t } from '@/i18n/fa';
import { haptics } from '@/lib/haptics';
import { Button, confirm, cx, HeroCard, Icon, IconTile, Surface, Text, toast } from '@/ui';

/** Where sync stands and the button that runs it; beside it the code that connects another device, and the way out. */
export function SyncPage() {
  const connected = useConnected();
  return (
    <Page title={t.sync.title} heading={t.sync.title} crumbs={[{ label: t.settings.title, to: '/settings' }]} ask={false}>
      {connected ? (
        <Columns lead={<Status />}>
          <Code />
          <Leave />
        </Columns>
      ) : (
        <NotConnected />
      )}
    </Page>
  );
}

function NotConnected() {
  return (
    <HeroCard pattern="rings" seed={2} className={styles.sync} style={{ maxWidth: 620, width: '100%', marginInline: 'auto' }}>
      <Route state="off" />
      <div>
        <Text as="h2" variant="headline" weight="extrabold" color="onHero">
          {t.sync.notConnected}
        </Text>
        <Text as="p" color="onHeroMuted" className="balance">
          {t.sync.intro}
        </Text>
      </div>
      <Button to="/connect" icon="key-outline" size="lg" variant="onHero">
        {t.courses.openSync}
      </Button>
    </HeroCard>
  );
}

function Status() {
  const { sync, syncing, failed, done } = useSyncNow();
  const error = useSyncStore((s) => s.error);
  const status = useSyncStatusText(useNow());
  return (
    <HeroCard pattern="rings" seed={2} className={styles.sync}>
      <Route state={syncing ? 'flowing' : failed ? 'failed' : 'on'} />
      <div>
        <Text as="h2" variant="headline" weight="extrabold" color="onHero">
          {t.sync.connected}
        </Text>
        <Text as="p" color="onHeroMuted" aria-live="polite">
          {status}
        </Text>
      </div>
      {failed && error ? (
        <p role="alert" className={styles.syncError}>
          {t.sync.errors[error]}
        </p>
      ) : null}
      <Button icon={done ? 'checkmark' : 'sync'} size="lg" variant="onHero" loading={syncing} onClick={sync}>
        {t.sync.syncNow}
      </Button>
      <Text as="p" variant="caption" color="onHeroMuted" className="balance" style={{ maxWidth: 420 }}>
        {t.sync.autoHint}
      </Text>
    </HeroCard>
  );
}

/** The phone and this browser, and the cloud between them: what sync joins. */
function Route({ state }: { state: 'on' | 'off' | 'failed' | 'flowing' }) {
  const wire = cx(styles.wire, state === 'flowing' && styles.flowing);
  return (
    <div className={styles.route} aria-hidden style={{ opacity: state === 'off' ? 0.72 : 1 }}>
      <span className={styles.stop}>
        <Icon name="phone-portrait-outline" size={26} />
      </span>
      <span className={wire} />
      <span className={cx(styles.stop, styles.middle, state === 'failed' && styles.failed)}>
        <Icon name={state === 'off' ? 'cloud-offline-outline' : state === 'failed' ? 'alert-circle-outline' : 'cloud-done-outline'} size={40} />
      </span>
      <span className={wire} />
      <span className={styles.stop}>
        <Icon name="desktop-outline" size={26} />
      </span>
    </div>
  );
}

const HIDDEN = '••••-••••-••••-••••-••••-••••';
/** How long the code stays on screen by itself. */
const SHOWN_MS = 60_000;

/** The code that connects another device: fetched, and shown, only when it is asked for. */
function Code() {
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState<'reveal' | 'copy' | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!code) return;
    const timer = setTimeout(() => setCode(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [code]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const fetchCode = async (why: 'reveal' | 'copy') => {
    if (code) return code;
    setBusy(why);
    try {
      return formatSyncCode(await revealCode());
    } catch (e) {
      toast(e instanceof SyncError && e.kind === 'invalid_code' ? t.sync.errors.invalid_code : t.sync.revealFailed, 'alert-circle');
      return null;
    } finally {
      setBusy(null);
    }
  };
  const copy = async () => {
    const text = await fetchCode('copy');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      haptics.success();
      setCopied(true);
      toast(t.sync.copied);
    } catch {
      // The browser would not let the page copy: the code is shown, to be copied by hand.
      setCode(text);
      toast(t.sync.copyFailed, 'alert-circle');
    }
  };

  return (
    <Surface className={styles.code}>
      <div className={styles.dateHead}>
        <IconTile icon="key-outline" tone="accent" size={46} />
        <Text as="h2" variant="title" weight="bold" className="grow">
          {t.sync.codeLabel}
        </Text>
      </div>
      <div className={cx(styles.codeBox, !code && styles.hidden)} aria-hidden={!code}>
        {(code ?? HIDDEN).split('-').map((group, i) => (
          <span key={i}>{group}</span>
        ))}
      </div>
      <Text as="p" variant="caption" color="muted">
        {t.sync.codeHint}
      </Text>
      <div className={styles.codeActions}>
        <Button icon={code ? 'eye-off-outline' : 'eye-outline'} variant="outline" loading={busy === 'reveal'} onClick={() => (code ? setCode(null) : void fetchCode('reveal').then(setCode))}>
          {code ? t.sync.hide : t.sync.reveal}
        </Button>
        <Button icon={copied ? 'checkmark' : 'copy-outline'} variant="tonal" loading={busy === 'copy'} onClick={() => void copy()}>
          {t.sync.copy}
        </Button>
      </div>
    </Surface>
  );
}

function Leave() {
  const [busy, setBusy] = useState(false);
  const leave = async () => {
    if (!(await confirm({ title: t.sync.disconnectTitle, message: t.sync.disconnectMessage, confirm: t.sync.disconnectConfirm, cancel: t.common.cancel, danger: true }))) return;
    setBusy(true);
    try {
      // The code is in a cookie only the server can take away, so this browser is not left until it has.
      await closeSession();
      useSyncStore.getState().disconnect();
      toast(t.sync.disconnected);
    } catch {
      toast(t.sync.disconnectFailed, 'alert-circle');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button icon="log-out-outline" variant="glass" loading={busy} onClick={() => void leave()} style={{ alignSelf: 'center' }}>
      {t.sync.disconnect}
    </Button>
  );
}
