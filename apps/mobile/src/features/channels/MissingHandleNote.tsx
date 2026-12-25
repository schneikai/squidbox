import WarningNote, { type WarningNoteProps } from '@/components/WarningNote';

type MissingHandleNoteProps = {
  /** How many of the text's mentions have no handle on the channel: the note shows only for some. */
  missingCount: number;
  channel: { name: string } | undefined;
  style?: WarningNoteProps['style'];
};

/**
 * The warning in the composer of a channel copy whose text mentions a contact without a handle on
 * the channel: what its yellow chip means (the name is sent as plain text, textForChannel) and that a
 * tap opens the contact. Nothing without a channel or such a mention. style is for layout only.
 */
export default function MissingHandleNote({ missingCount, channel, style }: MissingHandleNoteProps) {
  if (!channel || missingCount === 0) return null;

  const names = missingCount === 1 ? 'The yellow name has' : 'The yellow names have';
  const sent = missingCount === 1 ? 'is sent' : 'are sent';
  const tap = missingCount === 1 ? 'Tap it' : 'Tap one';
  return (
    <WarningNote style={style}>
      {`${names} no ${channel.name} handle and ${sent} as plain text. ${tap} to open the contact.`}
    </WarningNote>
  );
}
