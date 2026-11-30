import {
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
    type FocusEvent,
    type KeyboardEvent,
} from "react";

type Props<T extends string> = {
    /** What's being chosen, e.g. "Language" (for screen readers). */
    label: string;
    value: T;
    options: readonly T[];
    onChange: (value: T) => void;
    /** Optional per-option style, e.g. to preview each font in itself. */
    optionStyle?: (option: T) => CSSProperties | undefined;
};

/*
 * "[ VALUE | OPTIONS ∨ ]" control from the Subtitle Settings mockup, as a real
 * dropdown: clicking opens a list of every option below it, picking one
 * selects it and closes the list.
 *
 * Keyboard: Enter / Space / ↓ open it, ↑ ↓ Home End move, Enter / Space pick,
 * Esc closes (without closing the whole pop-up), Tab moves on and closes it.
 */
export default function OptionsDropdown<T extends string>({
    label,
    value,
    options,
    onChange,
    optionStyle,
}: Props<T>) {
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const listId = useId();
    const displayRef = useRef<HTMLSpanElement>(null);
    const valueRef = useRef<HTMLSpanElement>(null);

    // Shrink the shown value just enough if it's wider than its box (e.g.
    // "ATKINSON BOLD" in bold). Short values keep the normal size. Re-checked
    // when the value changes, when web fonts finish loading and on resize.
    useLayoutEffect(() => {
        const box = displayRef.current;
        const text = valueRef.current;
        if (!box || !text) return;
        const fit = () => {
            text.style.fontSize = "";
            const cs = getComputedStyle(box);
            const available = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
            const needed = text.offsetWidth;
            if (needed > available) {
                const size = parseFloat(getComputedStyle(text).fontSize);
                text.style.fontSize = `${(size * available * 0.97) / needed}px`;
            }
        };
        fit();
        document.fonts?.ready.then(fit);
        const ro = new ResizeObserver(fit);
        ro.observe(box);
        return () => ro.disconnect();
    }, [value]);

    // On open: bring the list into view and focus the current choice.
    useEffect(() => {
        if (!open) return;
        listRef.current?.scrollIntoView({ block: "nearest" });
        optionRefs.current[Math.max(0, options.indexOf(value))]?.focus();
    }, [open, options, value]);

    const close = (refocus: boolean) => {
        setOpen(false);
        if (refocus) triggerRef.current?.focus();
    };

    const choose = (option: T) => {
        onChange(option);
        close(true);
    };

    const onTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
        }
    };

    const onListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        const items = optionRefs.current.filter(Boolean) as HTMLButtonElement[];
        const i = items.indexOf(document.activeElement as HTMLButtonElement);
        const focusAt = (n: number) => items[(n + items.length) % items.length]?.focus();
        if (e.key === "ArrowDown") focusAt(i + 1);
        else if (e.key === "ArrowUp") focusAt(i - 1);
        else if (e.key === "Home") focusAt(0);
        else if (e.key === "End") focusAt(items.length - 1);
        else if (e.key === "Escape") {
            e.stopPropagation(); // close just the list, not the whole pop-up
            close(true);
        } else return;
        e.preventDefault();
    };

    // Close when focus leaves the control (Tab away, click elsewhere).
    const onBlur = (e: FocusEvent<HTMLDivElement>) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
    };

    return (
        <div className="sub-select" onBlur={onBlur}>
            <button
                ref={triggerRef}
                type="button"
                className="sub-modal__split-btn"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                aria-label={`${label}: ${value}`}
                onClick={() => setOpen((o) => !o)}
                onKeyDown={onTriggerKeyDown}
            >
                <span ref={displayRef} className="sub-modal__split-display" style={optionStyle?.(value)}>
                    <span ref={valueRef} className="sub-select__value">
                        {value}
                    </span>
                </span>
                <span className="sub-modal__split-action">
                    OPTIONS{" "}
                    <span className={`sub-modal__caret${open ? " sub-modal__caret--open" : ""}`}>∨</span>
                </span>
            </button>

            {open && (
                <div
                    ref={listRef}
                    id={listId}
                    role="listbox"
                    aria-label={label}
                    className="sub-select__list"
                    onKeyDown={onListKeyDown}
                >
                    {options.map((option, i) => (
                        <button
                            key={option}
                            ref={(el) => {
                                optionRefs.current[i] = el;
                            }}
                            type="button"
                            role="option"
                            aria-selected={option === value}
                            tabIndex={option === value ? 0 : -1}
                            className="sub-select__option"
                            style={optionStyle?.(option)}
                            onClick={() => choose(option)}
                        >
                            {option}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
