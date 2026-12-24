import { GroupDialog } from "./CreateGroupDialog.jsx";

export function EditGroupDialog({ group, onClose, onSave, onCloseGroup }) {
  return group && (
    <GroupDialog key={group.id} group={group} onClose={onClose} onCloseGroup={onCloseGroup}
      onSubmit={(title, color) => onSave(group.id, { title, color })} />
  );
}
