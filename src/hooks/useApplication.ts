import { Application } from 'pixi.js';
import { useContext } from 'react';
import { Context } from '../components/Context';

/**
 * @description Retrieves the nearest Pixi.js Application from the Pixi React context.
 */
export function useApplication()
{
    const appContext = useContext(Context);

    if (!appContext || !(appContext.app instanceof Application))
    {
        throw new Error('No Context found with `Application`. Make sure to wrap component with `Application`');
    }

    return appContext;
}
