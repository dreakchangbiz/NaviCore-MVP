import { useEffect, useState } from 'react';

/**
 * useDebounce Hook
 * 
 * Returns a debounced version of the value provided.
 * Useful for delaying search queries or expensive operations until the user stops typing.
 * 
 * @param value The value to debounce
 * @param delay The delay in milliseconds
 */
export function useDebounce<T>(value: T, delay: number): T {
    const [debouncedValue, setDebouncedValue] = useState<T>(value);

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);

    return debouncedValue;
}
