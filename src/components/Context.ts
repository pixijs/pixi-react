import { createContext } from 'react';
import { type ApplicationState } from '../typedefs/ApplicationState';

export const Context = createContext<ApplicationState | undefined>(undefined);

export const ContextProvider = Context.Provider;
export const ContextConsumer = Context.Consumer;
