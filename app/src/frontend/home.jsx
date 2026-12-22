import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Text,
  xcss,
} from '@forge/react';
import { invoke, router } from '@forge/bridge';

const panel = xcss({
  padding: 'space.300',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.200',
  maxWidth: '760px',
});

const App = () => {
  const [data, setData] = useState(null);
  const [space, setSpace] = useState(null);
  const [busy, setBusy] = useState(null);
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);

  const load = async () => {
    try {
      setData(await invoke('home'));
    } catch (e) {
      setError(String(e?.message || e));
    }
  };
  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    if (!space) return;
    setBusy('create');
    setError(null);
    setNote(null);
    try {
      const r = await invoke('createSample', { spaceId: space.value });
      setNote(r.already ? 'Sample pages are already in that space.' : 'Sample pages are ready: one original and six earlier copies.');
      await load();
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(null);
    }
  };
  const remove = async () => {
    setBusy('remove');
    setError(null);
    try {
      const r = await invoke('removeSample');
      setNote(`Removed ${r.removed} sample pages (they are in the space trash).`);
      await load();
    } catch (e) {
      setError(String(e?.message || e));
    } finally {
      setBusy(null);
    }
  };

  if (!data && !error) return <Spinner label="Loading" />;
  const sample = data?.samples?.[0];
  const options = (data?.spaces || []).map((s) => ({ label: `${s.name} (${s.key})`, value: s.id }));

  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading size="large">Before You</Heading>
        <Text>
          When you copy a Confluence page, Before You shows what most people who copied it before you went on to change, so you can
          fix it in one click instead of finding out later.
        </Text>
      </Stack>

      {error && (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      )}
      {note && (
        <SectionMessage appearance="success">
          <Text>{note}</Text>
        </SectionMessage>
      )}

      <Box xcss={panel}>
        <Stack space="space.200">
          <Heading size="small">Try it in two minutes</Heading>
          {!sample ? (
            <Stack space="space.150">
              <Text>1. Pick a space. Before You adds a sample “Partner Proposal” page and six earlier copies of it, each with its own edits and notes.</Text>
              <Inline space="space.100" alignBlock="center" shouldWrap>
                <Box xcss={xcss({ width: '360px' })}>
                  <Select options={options} placeholder="Choose a space" onChange={(o) => setSpace(o)} value={space} />
                </Box>
                <Button appearance="primary" isDisabled={!space || !!busy} onClick={create}>
                  {busy === 'create' ? 'Creating pages…' : 'Create sample pages'}
                </Button>
              </Inline>
            </Stack>
          ) : (
            <Stack space="space.150">
              <Text>{`Sample pages are in the space “${sample.spaceName}”.`}</Text>
              <Text>2. Open the original, then copy it with ••• → Copy. Publish the copy.</Text>
              <Text>3. On the new page, the banner shows what the six earlier copies changed. Apply or keep each one.</Text>
              <Text>4. Go back to the original. Its banner lets you fix the original once for everyone.</Text>
              <Inline space="space.100" shouldWrap>
                <Button appearance="primary" onClick={() => router.navigate(sample.masterUrl)}>
                  Open the original
                </Button>
                <Button appearance="subtle" isDisabled={!!busy} onClick={remove}>
                  {busy === 'remove' ? 'Removing…' : 'Remove sample pages'}
                </Button>
              </Inline>
            </Stack>
          )}
        </Stack>
      </Box>

      <Box xcss={panel}>
        <Stack space="space.150">
          <Heading size="small">Pages people copy</Heading>
          {data?.watched?.length ? (
            data.watched.map((w) => (
              <Inline key={w.id} space="space.100" alignBlock="center" spread="space-between">
                <Button appearance="subtle" onClick={() => router.navigate(w.url)}>
                  {w.title}
                </Button>
                <Lozenge appearance="discovery">
                  {w.copies} {w.copies === 1 ? 'copy' : 'copies'}
                </Lozenge>
              </Inline>
            ))
          ) : (
            <Text color="color.text.subtle">No copies yet. Before You starts counting the next time someone copies a page.</Text>
          )}
        </Stack>
      </Box>

      <Text size="small" color="color.text.subtle">
        Before You runs on Atlassian. It only reads pages the person viewing can open, and it only edits a page when someone presses a
        button on that page.
      </Text>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
