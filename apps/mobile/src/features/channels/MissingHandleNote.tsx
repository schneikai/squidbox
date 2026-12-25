import WarningNote, { type WarningNoteProps } from '@/components/WarningNote';

type MissingHandleNoteProps = {
  /** How many of the text's mentions have no handle on the channel: the note shows only for some. */
  missingCount: number;
  /** Only "Missing handle", for a copy's card in Send to channels; its composer also says what it means. */
  isShort?: boolean;
  style?: WarningNoteProps['style'];
};

/**
 * The warning for a channel copy whose text mentions a contact without a handle on the channel,
 * the yellow chip's (its name goes out as plain text, textForChannel), and in the composer that a tap on the chip adds one. Nothing without such a
 * mention. style is for layout only.
 */
export default function MissingHandleNote({ missingCount, isShort = false, style }: MissingHandleNoteProps) {
  if (missingCount === 0) return null;

  const isOne = missingCount === 1;
  const label = isOne ? 'Missing handle' : 'Missing handles';
  const fix = isOne ? 'Tap the name to add one.' : 'Tap a name to add one.';
  return <WarningNote style={style}>{isShort ? label : `${label}. ${fix}`}</WarningNote>;
}
