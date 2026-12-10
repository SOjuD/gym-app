import { useEffect } from 'react';

export function useUnsavedChanges(hasUnsavedChanges: boolean) {
  useEffect(() => {
    const preventNavigation = (event: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', preventNavigation);
    return () => window.removeEventListener('beforeunload', preventNavigation);
  }, [hasUnsavedChanges]);
}
