import { FootnoteReference } from './PageFootnotes';
import { datasetSources } from './dataset-sources';

export function DatasetSourceReference({ datasetId, text }: { datasetId: string; text?: string }) {
  const source = datasetSources[datasetId];
  return source ? <FootnoteReference text={text ?? source.description} links={source.links} /> : null;
}
