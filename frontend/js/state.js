export const state = {
  items: new Map(),   // id -> last known item object from the server
  selectedId: null,   // selected item: green border, Add/Edit target it
  checkedIds: [],     // checked items: yellow border, Action menu operates on them
};
