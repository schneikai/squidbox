import IconRowsCard from './IconRowsCard';

import Button from '@/components/Button';

type ContactListName = { id: string; name: string };

/**
 * The lists a contact's form puts it in, as a card like its places (PlacesField): one row per list
 * with × to take it out of the draft, "Add to list" at the card's end.
 */
type ListsFieldProps = {
  lists: readonly ContactListName[];
  onRemove: (list: ContactListName) => void;
  onAdd: () => void;
};

export default function ListsField({ lists, onRemove, onAdd }: ListsFieldProps) {
  return (
    <IconRowsCard
      icon="list"
      rows={lists.map((list) => ({
        key: list.id,
        title: list.name,
        trailing: (
          <Button icon="close" onPress={() => onRemove(list)} accessibilityLabel={`Remove from ${list.name}`} />
        ),
      }))}
      addLabel="Add to list"
      onAdd={onAdd}
    />
  );
}
