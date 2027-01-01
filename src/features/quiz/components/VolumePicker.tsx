import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { coverSize } from '@/features/library/bookArt';
import { BookCover } from '@/features/library/components/BookCover';
import { courseGlyph } from '@/features/library/courseArt';
import { volumeParts, type Volume } from '@/features/library/shelf';
import { t } from '@/i18n/fa';
import { cx, Icon, Surface, Text } from '@/ui';

import { askedIn } from '../standing';
import styles from './quiz.module.css';

export type CheckState = 'on' | 'off' | 'mixed';

export function checkState(ids: readonly string[], selected: ReadonlySet<string>): CheckState {
  const ticked = ids.filter((id) => selected.has(id)).length;
  return ticked === 0 ? 'off' : ticked === ids.length ? 'on' : 'mixed';
}

/** A leaf-shaped box: ticked, empty, or a dash when only some of what it stands for is picked. */
function Box({ state, label, onChange }: { state: CheckState; label: string; onChange: () => void }) {
  return (
    <input
      type="checkbox"
      className={styles.box}
      aria-label={label}
      checked={state === 'on'}
      onChange={onChange}
      ref={(box) => {
        if (box) box.indeterminate = state === 'mixed';
      }}
    />
  );
}

export interface VolumePickerProps {
  volume: Volume;
  course: Course;
  selected: ReadonlySet<string>;
  /** Whether the volume's chapters are shown under it. */
  open: boolean;
  onOpen: () => void;
  onToggle: (ids: readonly string[], on: boolean) => void;
}

/** How wide an ordinary book stands in a row. */
const COVER_UNIT = 32;

/**
 * A volume as one row: its box ticks every chapter at once, the rest of the row opens the
 * chapters (grouped by part, each part with a box of its own) to pick among them.
 */
export function VolumePicker({ volume, course, selected, open, onOpen, onToggle }: VolumePickerProps) {
  const catalog = useCatalog();
  const parts = volumeParts(catalog, volume);
  const state = checkState(volume.chapterIds, selected);
  const ticked = volume.chapterIds.filter((id) => selected.has(id)).length;
  const grouped = parts.length > 1;
  return (
    <Surface className={styles.course} padding={0}>
      <div className={styles.courseRow}>
        <button
          type="button"
          onClick={onOpen}
          aria-expanded={open}
          aria-label={`${open ? t.builder.hideChapters : t.builder.showChapters}: ${volume.title}`}
          className={styles.courseMain}
          style={{ order: 1, paddingInlineStart: 0, paddingInlineEnd: 20 }}>
          <span aria-hidden style={{ flex: 'none', width: coverSize(volume.kind, COVER_UNIT).width }}>
            <BookCover book={volume} glyph={courseGlyph(course)} mini />
          </span>
          <span className="col grow">
            <Text weight="bold" bidi lines={2}>
              {volume.title}
            </Text>
            <Text variant="caption" color={state === 'off' ? 'muted' : 'primary'} weight={state === 'off' ? 'regular' : 'semibold'}>
              {t.builder.chaptersOf(ticked, volume.chapterIds.length)}
            </Text>
          </span>
          <Icon name="chevron-down" size={19} />
        </button>
        <label className={styles.boxTarget}>
          <Box state={state} label={volume.title} onChange={() => onToggle(volume.chapterIds, state !== 'on')} />
        </label>
      </div>
      <div className={styles.chapters} data-open={open}>
        <div>
          {parts.map((part, i) => {
            const ids = part.chapters.map((c) => c.id);
            const partState = checkState(ids, selected);
            return (
              <div key={part.title ?? i}>
                {part.title && grouped ? (
                  <label className={cx(styles.pick, styles.partPick)}>
                    <Box state={partState} label={part.title} onChange={() => onToggle(ids, partState !== 'on')} />
                    <Text weight="bold" bidi className="grow">
                      {part.title}
                    </Text>
                  </label>
                ) : null}
                {part.chapters.map((chapter) => (
                  <label key={chapter.id} className={cx(styles.pick, part.title && grouped && styles.deeper)}>
                    <Box state={selected.has(chapter.id) ? 'on' : 'off'} label={chapter.title} onChange={() => onToggle([chapter.id], !selected.has(chapter.id))} />
                    <span className="col grow">
                      <Text variant="caption" color="faint">
                        {chapterLabel(chapter)}
                      </Text>
                      <Text bidi>{chapter.title}</Text>
                    </span>
                    <Text variant="caption" color="muted" style={{ flex: 'none' }}>
                      {t.common.questions(askedIn(catalog, [chapter.id]).length)}
                    </Text>
                  </label>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </Surface>
  );
}
