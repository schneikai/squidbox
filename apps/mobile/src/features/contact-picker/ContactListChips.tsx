import { ScrollView, StyleSheet } from 'react-native';

import Chip from '@/components/Chip';
import { layout, space } from '@/styles/designTokens';

export type ContactListChip = { id: string; name: string };

type ContactListChipsProps = {
  lists: readonly ContactListChip[];
  selectedId: string | null;
  onSelect: (listId: string | null) => void;
};

/**
 * The lists a picker of contacts narrows to, as chips on one line under its search field, scrolling
 * sideways when they don't fit: All first, then `lists` (Favorites among them, with its heart). One is
 * on at a time; a tap on the one that is on goes back to All. `onSelect` gets the list's id, or null
 * for All.
 */
export default function ContactListChips({ lists, selectedId, onSelect }: ContactListChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.row}
      style={styles.strip}
    >
      <Chip label="All" isSelected={selectedId === null} onPress={() => onSelect(null)} />
      {lists.map((list) => (
        <Chip
          key={list.id}
          label={list.name}
          icon={list.id === 'favorites' ? 'heart' : undefined}
          isSelected={selectedId === list.id}
          onPress={() => onSelect(selectedId === list.id ? null : list.id)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexGrow: 0,
    marginTop: space.md,
  },
  row: {
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: layout.sideGutter,
  },
});
