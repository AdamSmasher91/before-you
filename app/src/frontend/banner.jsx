import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  Inline,
  Lozenge,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  SectionMessage,
  Stack,
  Text,
  Tooltip,
  xcss,
} from '@forge/react';
import { invoke, router } from '@forge/bridge';

const card = xcss({
  padding: 'space.200',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.200',
  backgroundColor: 'elevation.surface',
});
const addedBox = xcss({
  paddingInline: 'space.100',
  paddingBlock: 'space.050',
  borderRadius: 'border.radius',
  backgroundColor: 'color.background.success',
});
const dotOn = xcss({ width: '10px', height: '10px', borderRadius: 'border.radius.circle', backgroundColor: 'color.background.discovery.bold' });
const dotOff = xcss({ width: '10px', height: '10px', borderRadius: 'border.radius.circle', backgroundColor: 'color.background.neutral' });

const LABEL = {
  remove: { text: 'Most copies removed this', look: 'removed' },
  change: { text: 'Most copies changed this', look: 'moved' },
  add: { text: 'Most copies added this', look: 'success' },
  fill: { text: 'Everyone rewrote this', look: 'inprogress' },
};

function Tally({ n, count }) {
  return (
    <Tooltip content={`${n} of the ${count} earlier copies did this`}>
      <Inline space="space.050" alignBlock="center">
        {Array.from({ length: count }, (_, i) => (
          <Box key={i} xcss={i < n ? dotOn : dotOff} />
        ))}
        <Text size="small" color="color.text.subtle">
          {n} of {count}
        </Text>
      </Inline>
    </Tooltip>
  );
}

function Notes({ reasons }) {
  if (!reasons?.length) return null;
  return (
    <Stack space="space.050">
      {reasons.slice(0, 2).map((r, k) => (
        <Text key={k} size="small" color="color.text.subtle">
          “{r.text}” · {r.title}
        </Text>
      ))}
    </Stack>
  );
}

function applyLabel(h, mode) {
  if (h.kind === 'remove') return mode === 'master' ? 'Remove from the original' : 'Take it out';
  if (h.kind === 'change') return mode === 'master' ? 'Update the original' : 'Use this';
  if (h.kind === 'add') return mode === 'master' ? 'Add to the original' : 'Add it';
  return null;
}

function HintCard({ h, mode, busy, done, onApply, onKeep }) {
  const label = LABEL[h.kind];
  const action = applyLabel(h, mode);
  return (
    <Box xcss={card}>
      <Stack space="space.150">
        <Inline spread="space-between" alignBlock="center" shouldWrap>
          <Lozenge appearance={label.look}>{label.text}</Lozenge>
          <Tally n={h.n} count={h.count} />
        </Inline>
        {h.kind === 'remove' && <Text as="strike">{h.text}</Text>}
        {h.kind === 'change' && (
          <Stack space="space.050">
            <Text as="strike" color="color.text.subtle">
              {h.text}
            </Text>
            <Text weight="semibold">{h.to}</Text>
          </Stack>
        )}
        {h.kind === 'add' && (
          <Box xcss={addedBox}>
            <Stack space="space.050">
              {(h.items || [{ text: h.text }]).map((it, k) => (
                <Text key={k} weight={k === 0 ? 'semibold' : 'regular'}>
                  {it.text}
                </Text>
              ))}
            </Stack>
          </Box>
        )}
        {h.kind === 'fill' && (
          <Stack space="space.050">
            <Text>{h.text}</Text>
            <Text size="small" color="color.text.subtle">
              For example: “{h.examples?.[0]?.text}”
            </Text>
          </Stack>
        )}
        <Notes reasons={h.reasons} />
        {done ? (
          <Text color="color.text.success">✓ {done}</Text>
        ) : (
          <Inline space="space.100">
            {action && (
              <Button appearance="primary" isDisabled={!!busy} onClick={() => onApply(h)}>
                {busy === h.id ? 'Saving…' : action}
              </Button>
            )}
            <Button appearance="subtle" isDisabled={!!busy} onClick={() => onKeep(h)}>
              {h.kind === 'fill' ? 'Got it' : 'Keep it'}
            </Button>
          </Inline>
        )}
      </Stack>
    </Box>
  );
}

const App = () => {
  const [st, setSt] = useState(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(null);
  const [done, setDone] = useState({});
  const [error, setError] = useState(null);
  const [tries, setTries] = useState(0);

  const load = async () => {
    try {
      setSt(await invoke('getState'));
    } catch (e) {
      setError(String(e?.message || e));
    }
  };
  useEffect(() => {
    load();
  }, []);
  // A brand-new copy may load before the copy event arrives: look again a couple of times.
  useEffect(() => {
    if (st && st.mode === 'none' && st.fresh && tries < 2) {
      const t = setTimeout(() => {
        setTries(tries + 1);
        load();
      }, 5000);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [st, tries]);

  if (!st || !st.hints?.length) return null;
  const master = st.mode === 'master';
  const pending = st.hints.filter((h) => !done[h.id]);
  const changed = Object.values(done).some((d) => !d.startsWith('Kept'));

  const onApply = async (h) => {
    setBusy(h.id);
    setError(null);
    try {
      const r = await invoke('apply', { hintId: h.id });
      if (!r?.ok) throw new Error(r?.error || 'Could not save');
      setDone({ ...done, [h.id]: master ? 'Done in the original' : 'Done on this page' });
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(null);
    }
  };
  const onKeep = async (h) => {
    setBusy(h.id);
    try {
      await invoke('dismiss', { hintId: h.id });
      setDone({ ...done, [h.id]: 'Kept as it is' });
    } finally {
      setBusy(null);
    }
  };
  const close = () => {
    setOpen(false);
    if (changed) router.reload();
  };

  const n = st.hints.length;
  const things = `${n} ${n === 1 ? 'thing' : 'things'}`;
  const title = master
    ? `This page has been copied ${st.copies} times. Most copies change ${things}.`
    : `${st.copies} earlier copies of this page changed ${things} you still have.`;
  const body = master
    ? 'Fix the original once, so the next person starts from a better page.'
    : `People who copied “${st.rootTitle || 'the original'}” before you kept fixing these. Have a look before you send it.`;

  return (
    <>
      <SectionMessage appearance={master ? 'information' : 'discovery'} title={title}>
        <Stack space="space.100">
          <Text>{body}</Text>
          <Inline space="space.100">
            <Button appearance="primary" onClick={() => setOpen(true)}>
              {master ? 'Fix the original' : `Review ${things}`}
            </Button>
          </Inline>
        </Stack>
      </SectionMessage>
      <ModalTransition>
        {open && (
          <Modal onClose={close} width="large" shouldScrollInViewport>
            <ModalHeader>
              <ModalTitle>{master ? 'What copies keep changing' : 'What earlier copies changed'}</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <Stack space="space.200">
                <Text color="color.text.subtle">
                  {master
                    ? `Compared ${st.copies} copies of this page with how they started.`
                    : `Compared ${st.copies} earlier copies of “${st.rootTitle || 'the original'}” with how they started. Only pages you can open are counted.`}
                </Text>
                {error && (
                  <SectionMessage appearance="error">
                    <Text>{error}</Text>
                  </SectionMessage>
                )}
                {st.hints.map((h) => (
                  <HintCard key={h.id} h={h} mode={st.mode} busy={busy} done={done[h.id]} onApply={onApply} onKeep={onKeep} />
                ))}
              </Stack>
            </ModalBody>
            <ModalFooter>
              <Text size="small" color="color.text.subtle">
                {pending.length ? `${pending.length} left to look at` : 'All done'}
              </Text>
              <Button appearance={pending.length ? 'subtle' : 'primary'} onClick={close}>
                {changed ? 'Done, show the page' : 'Close'}
              </Button>
            </ModalFooter>
          </Modal>
        )}
      </ModalTransition>
    </>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
