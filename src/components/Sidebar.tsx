import { useState } from "react";
import { Link } from "react-router-dom";
import { CameraIcon, HouseIcon, MaskIcon } from "./Icons";
import AccessibilityModal from "./AccessibilityModal";
import "./Sidebar.css";

type Props = {
    /** Show a HOME button (pages other than the landing page, which is home). */
    showHome?: boolean;
};

export default function Sidebar({ showHome = false }: Props) {
    const [a11yOpen, setA11yOpen] = useState(false);

    return (
        <nav className="sidebar" aria-label="Main">
            {/* App logo: decoration only, not a button (HOME does that job) */}
            <div className="sidebar__btn sidebar__home sidebar__logo" aria-hidden="true">
                <CameraIcon className="sidebar__home-icon" />
            </div>

            {showHome && (
                <Link to="/" className="sidebar__btn sidebar__btn--home">
                    <HouseIcon className="sidebar__house-icon" />
                    HOME
                </Link>
            )}

            <Link to="/genres" className="sidebar__btn sidebar__btn--genre">
                <MaskIcon className="sidebar__mask-icon" />
                GENRE
            </Link>

            <button
                type="button"
                className="sidebar__btn sidebar__btn--accessibility"
                aria-haspopup="dialog"
                aria-keyshortcuts="`"
                onClick={() => setA11yOpen(true)}
            >
                ACCESSIBILITY
            </button>

            <Link to="/discover" className="sidebar__btn sidebar__btn--discovery">
                DISCOVERY
            </Link>

            <AccessibilityModal open={a11yOpen} onOpen={() => setA11yOpen(true)} onClose={() => setA11yOpen(false)} />
        </nav>
    );
}
