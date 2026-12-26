import { DefaultEventPriority } from 'react-reconciler/constants';

const store: {
    currentUpdatePriority: number,
    debug: boolean,
} = {
    currentUpdatePriority: DefaultEventPriority,
    debug: false,
};

export { store };
