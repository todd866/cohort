import manifest from './litfl-manifest.json';
import { LITFL_FIGURE_PREFIX, litflFigureFilename } from './open-figure-access';

/**
 * Filenames the anonymous `/figures/litfl/<name>` proxy may read.
 *
 * `litfl-manifest.json` is generated from two committed listing sources:
 * the save names in `scripts/ecg-database/fetch-litfl-images.sh`
 * (`OUTPUT_DIR/<file>`) and `litfl/<file>` references under `content/`,
 * `src/`, and `scripts/`, excluding tests and the `image-key.ts` example
 * `ecg.png`. A filename shape match is not admission.
 */
const admitted = new Set<string>();
for (const filename of manifest.filenames) {
  if (litflFigureFilename(`${LITFL_FIGURE_PREFIX}${filename}`) !== filename) {
    throw new Error(`LITFL manifest rejected ${filename}`);
  }
  admitted.add(filename);
}

export function isAdmittedLitflFilename(filename: string): boolean {
  return admitted.has(filename);
}
