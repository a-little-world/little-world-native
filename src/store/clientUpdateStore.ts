import { create } from 'zustand';

type ClientUpdate = 'available' | 'required';

type ClientUpdateState = {
  update: ClientUpdate | null;
  // 'later' on any of the user's devices; null until asked
  snoozed: boolean | null;
  inCall: boolean;
  notificationTappedAt: number;
  reportUpdate(update: string | null): void;
  setSnoozed(snoozed: boolean | null): void;
  setInCall(inCall: boolean): void;
};

export const useClientUpdateStore = create<ClientUpdateState>(set => ({
  update: null,
  snoozed: null,
  inCall: false,
  notificationTappedAt: 0,
  reportUpdate: update => {
    if (update === 'required') set({ update });
    else if (update === 'available')
      set(state => ({ update: state.update ?? update }));
  },
  setSnoozed: snoozed => set({ snoozed }),
  setInCall: inCall => set({ inCall }),
}));
