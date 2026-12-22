import { create } from 'zustand';

type ClientUpdate = 'available' | 'required';

type ClientUpdateState = {
  update: ClientUpdate | null;
  dismissed: boolean;
  inCall: boolean;
  reportUpdate(update: string | null): void;
  dismiss(): void;
  setInCall(inCall: boolean): void;
};

export const useClientUpdateStore = create<ClientUpdateState>(set => ({
  update: null,
  dismissed: false,
  inCall: false,
  reportUpdate: update => {
    if (update === 'required') set({ update });
    else if (update === 'available')
      set(state => ({ update: state.update ?? update }));
  },
  dismiss: () => set({ dismissed: true }),
  setInCall: inCall => set({ inCall }),
}));
