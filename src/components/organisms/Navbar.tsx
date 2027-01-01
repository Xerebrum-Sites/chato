"use client";

import { Fragment, useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Menu, X, ArrowRight, Star } from "lucide-react";
import { Button } from "@/components/atoms/Button";
import { IconBadge } from "@/components/atoms/IconBadge";
import { ChannelIcon } from "@/components/atoms/ChannelIcon";
import { productLinks, solutionLinks, topLevelLinks } from "@/lib/nav";
import { supportedChannels } from "@/lib/content";
import { URLS } from "@/lib/config";
import type { NavItem } from "@/lib/editorial/site";

type MenuKey = "producto" | "soluciones" | "recursos";

/** El grupo "Recursos" se ubica justo antes de este enlace. */
const CONTACT_HREF = "/contacto/";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const panelMotion = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: 8 },
  transition: { duration: 0.18, ease: EASE },
};

interface NavbarProps {
  /** Casos de éxito: se muestra dentro de Producto. `null` si no hay casos publicados. */
  stories?: NavItem | null;
  /** Grupo "Recursos" (blog, novedades y lo que se sume). `null` si no tiene contenido. */
  resources?: { label: string; links: NavItem[] } | null;
}

export function Navbar({ stories = null, resources = null }: NavbarProps) {
  const pathname = usePathname();
  return <Navigation key={pathname} pathname={pathname} stories={stories} resources={resources} />;
}

function Navigation({
  pathname,
  stories,
  resources,
}: { pathname: string } & Required<NavbarProps>) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState<MenuKey | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState<MenuKey | null>("producto");
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // El panel no debe quedar persistente: se cierra al salir del encabezado
  // o cuando la navegación termina en otra sección.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpen(null);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  // Cerrar con Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(null);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openMenu = useCallback((key: MenuKey) => {
    setOpen(key);
  }, []);

  const isHome = pathname === "/";
  const solid = !isHome || scrolled || open !== null;

  return (
    <header
      ref={headerRef}
      className={`fixed top-0 left-0 right-0 z-50 border-b transition-all duration-300 ${
        solid
          ? "bg-white/95 backdrop-blur-md border-gray-100 shadow-sm"
          : "bg-transparent border-transparent"
      }`}
    >
      <nav
        className={`max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between transition-all duration-300 ${
          scrolled ? "h-16" : "h-20 lg:h-24"
        }`}
      >
        {/* Logo */}
        <Link href="/" className="flex items-center shrink-0" aria-label="Axtroos — inicio">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={solid ? "/actros-logo.svg?v=1" : "/actros-logo-negative.svg?v=1"}
            alt="Axtroos"
            className={`w-auto transition-all duration-300 ${scrolled ? "h-6" : "h-7 lg:h-8"}`}
          />
        </Link>

        {/* Desktop nav */}
        <ul className="hidden lg:flex items-center gap-1">
          {/* Producto */}
          <li
            className="relative"
            onMouseEnter={() => openMenu("producto")}
            onPointerEnter={() => openMenu("producto")}
            onPointerLeave={() => setOpen(null)}
          >
            <MenuTrigger
              label="Producto"
              expanded={open === "producto"}
              inverted={!solid}
              onClick={() => openMenu("producto")}
            />
            <AnimatePresence>
              {open === "producto" && (
                <motion.div {...panelMotion} onPointerEnter={() => openMenu("producto")} className="absolute left-0 top-[calc(100%-1px)] z-[60] pt-3">
                  <div className="w-[620px] rounded-2xl border border-gray-100 bg-white shadow-xl shadow-gray-200/50 overflow-hidden">
                    <div className="grid grid-cols-2 gap-1 p-3">
                      {productLinks.map((link) => (
                        <Link
                          key={link.href}
                          href={link.href}
                          onClick={() => setOpen(null)}
                          className="flex items-start gap-3 rounded-xl p-3 hover:bg-violet-50 transition-colors group/item"
                        >
                          {link.icon && <IconBadge icon={link.icon} size="sm" />}
                          <span>
                            <span className="block text-sm font-semibold text-gray-900 group-hover/item:text-violet-700">
                              {link.label}
                            </span>
                            {link.description && (
                              <span className="block text-xs text-gray-500 mt-0.5 leading-snug">
                                {link.description}
                              </span>
                            )}
                          </span>
                        </Link>
                      ))}
                    </div>
                    {stories && (
                      <div className="px-3 pb-3">
                        <Link
                          href={stories.href}
                          onClick={() => setOpen(null)}
                          className="flex items-center gap-3 rounded-xl bg-violet-50/70 px-4 py-3 hover:bg-violet-100 transition-colors group/item"
                        >
                          <IconBadge icon={Star} size="sm" />
                          <span>
                            <span className="block text-sm font-semibold text-gray-900 group-hover/item:text-violet-700">
                              {stories.label}
                            </span>
                            {stories.description && (
                              <span className="block text-xs text-gray-500 mt-0.5 leading-snug">{stories.description}</span>
                            )}
                          </span>
                          <ArrowRight className="ml-auto w-4 h-4 text-violet-600" strokeWidth={2} />
                        </Link>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-4 bg-gray-50 border-t border-gray-100 px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-medium text-gray-500">Centralizás:</span>
                        <div className="flex items-center gap-1.5">
                          {supportedChannels.map((c) => (
                            <ChannelIcon key={c} channel={c} size="sm" />
                          ))}
                        </div>
                      </div>
                      <Link
                        href="/contacto/"
                        onClick={() => setOpen(null)}
                        className="text-xs font-semibold text-violet-700 hover:text-violet-800 inline-flex items-center gap-1"
                      >
                        Solicitar demo <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                      </Link>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </li>

          {/* Soluciones */}
          <li
            className="relative"
            onMouseEnter={() => openMenu("soluciones")}
            onPointerEnter={() => openMenu("soluciones")}
            onPointerLeave={() => setOpen(null)}
          >
            <MenuTrigger
              label="Soluciones"
              expanded={open === "soluciones"}
              inverted={!solid}
              onClick={() => openMenu("soluciones")}
            />
            <AnimatePresence>
              {open === "soluciones" && (
                <motion.div {...panelMotion} onPointerEnter={() => openMenu("soluciones")} className="absolute left-0 top-[calc(100%-1px)] z-[60] pt-3">
                  <div className="w-[680px] rounded-2xl border border-gray-100 bg-white shadow-xl shadow-gray-200/50 overflow-hidden">
                    <div className="px-5 pt-4 pb-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                        Casos de uso por industria
                      </p>
                    </div>
                    <div className="grid grid-cols-3 gap-1 p-3">
                      {solutionLinks.map((link) => (
                        <Link
                          key={link.href}
                          href={link.href}
                          onClick={() => setOpen(null)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 hover:bg-violet-50 transition-colors group/item"
                        >
                          {link.icon && <IconBadge icon={link.icon} size="sm" />}
                          <span className="text-sm font-medium text-gray-700 group-hover/item:text-violet-700 leading-tight">
                            {link.label}
                          </span>
                        </Link>
                      ))}
                    </div>
                    <div className="bg-gray-50 border-t border-gray-100 px-5 py-3.5">
                      <Link
                        href="/casos-de-uso/"
                        onClick={() => setOpen(null)}
                        className="text-xs font-semibold text-violet-700 hover:text-violet-800 inline-flex items-center gap-1"
                      >
                        Ver todos los casos de uso <ArrowRight className="w-3.5 h-3.5" strokeWidth={2} />
                      </Link>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </li>

          {/* Top-level directos */}
          {topLevelLinks.map((link) => (
            <Fragment key={link.href}>
              {/* Recursos: contenido de lectura agrupado (blog, novedades y lo que se sume), antes de Contacto. */}
              {link.href === CONTACT_HREF && resources && (
                <li
                  className="relative"
                  onMouseEnter={() => openMenu("recursos")}
                  onPointerEnter={() => openMenu("recursos")}
                  onPointerLeave={() => setOpen(null)}
                >
                  <MenuTrigger
                    label={resources.label}
                    expanded={open === "recursos"}
                    inverted={!solid}
                    onClick={() => openMenu("recursos")}
                  />
                  <AnimatePresence>
                    {open === "recursos" && (
                      <motion.div {...panelMotion} onPointerEnter={() => openMenu("recursos")} className="absolute left-0 top-[calc(100%-1px)] z-[60] pt-3">
                        <div className="w-[320px] rounded-2xl border border-gray-100 bg-white shadow-xl shadow-gray-200/50 overflow-hidden">
                          <div className="p-3 space-y-1">
                            {resources.links.map((item) => (
                              <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setOpen(null)}
                                className="block rounded-xl p-3 hover:bg-violet-50 transition-colors group/item"
                              >
                                <span className="block text-sm font-semibold text-gray-900 group-hover/item:text-violet-700">
                                  {item.label}
                                </span>
                                {item.description && (
                                  <span className="block text-xs text-gray-500 mt-0.5 leading-snug">{item.description}</span>
                                )}
                              </Link>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              )}
              <li>
                <Link
                  href={link.href}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors duration-150 ${
                    solid ? "text-gray-600 hover:text-violet-600 hover:bg-violet-50" : "text-white/85 hover:text-white hover:bg-white/10"
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            </Fragment>
          ))}
        </ul>

        {/* CTAs */}
        <div className="hidden lg:flex items-center gap-3">
          <a
            href={URLS.signIn}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              solid ? "text-gray-600 hover:text-violet-600" : "border border-white/70 text-white hover:bg-white/10"
            }`}
          >
            Iniciar sesión
          </a>
          <Button href="/contacto/" size="sm">
            Solicitar demo
          </Button>
        </div>

        {/* Mobile hamburger */}
        <button
          className={`lg:hidden p-2 rounded-lg transition-colors ${solid ? "text-gray-700 hover:bg-gray-100" : "text-white hover:bg-white/10"}`}
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </nav>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden bg-white border-b border-gray-100 shadow-lg overflow-hidden"
          >
            <div className="max-h-[calc(100vh-4rem)] overflow-y-auto px-4 py-4 space-y-1">
              <MobileAccordion
                title="Producto"
                openKey="producto"
                current={mobileSection}
                setCurrent={setMobileSection}
                links={stories ? [...productLinks, stories] : productLinks}
                onNavigate={() => setMobileOpen(false)}
              />
              <MobileAccordion
                title="Soluciones"
                openKey="soluciones"
                current={mobileSection}
                setCurrent={setMobileSection}
                links={solutionLinks}
                onNavigate={() => setMobileOpen(false)}
              />
              {topLevelLinks.map((link) => (
                <Fragment key={link.href}>
                  {link.href === CONTACT_HREF && resources && (
                    <MobileAccordion
                      title={resources.label}
                      openKey="recursos"
                      current={mobileSection}
                      setCurrent={setMobileSection}
                      links={resources.links}
                      onNavigate={() => setMobileOpen(false)}
                    />
                  )}
                  <Link
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className="block px-3 py-3 text-sm font-semibold text-gray-800 hover:bg-violet-50 hover:text-violet-700 rounded-lg transition-colors"
                  >
                    {link.label}
                  </Link>
                </Fragment>
              ))}
              <div className="pt-3 mt-2 border-t border-gray-100 space-y-2">
                <a
                  href={URLS.signIn}
                  className="block px-3 py-2.5 text-sm font-medium text-gray-600 text-center hover:text-violet-600"
                >
                  Iniciar sesión
                </a>
                <Button href={URLS.signIn} size="md" className="w-full justify-center">
                  Empezar gratis
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function MenuTrigger({
  label,
  expanded,
  inverted,
  onClick,
}: {
  label: string;
  expanded: boolean;
  inverted: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={expanded}
      className={`inline-flex items-center gap-1 px-4 py-2 text-sm font-medium rounded-lg transition-colors duration-150 ${
        expanded ? "text-violet-700 bg-violet-50" : inverted ? "text-white/85 hover:text-white hover:bg-white/10" : "text-gray-600 hover:text-violet-600 hover:bg-violet-50"
      }`}
    >
      {label}
      <ChevronDown
        className={`w-4 h-4 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
        strokeWidth={2}
      />
    </button>
  );
}

function MobileAccordion({
  title,
  openKey,
  current,
  setCurrent,
  links,
  onNavigate,
}: {
  title: string;
  openKey: MenuKey;
  current: MenuKey | null;
  setCurrent: (k: MenuKey | null) => void;
  links: { label: string; href: string; description?: string; icon?: React.ComponentType<{ className?: string; strokeWidth?: number }> }[];
  onNavigate: () => void;
}) {
  const isOpen = current === openKey;
  return (
    <div className="border-b border-gray-50 last:border-0">
      <button
        type="button"
        onClick={() => setCurrent(isOpen ? null : openKey)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between px-3 py-3 text-sm font-semibold text-gray-800"
      >
        {title}
        <ChevronDown
          className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          strokeWidth={2}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-2 gap-1 pb-2">
              {links.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={onNavigate}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-600 hover:bg-violet-50 hover:text-violet-700 transition-colors"
                  >
                    {Icon && <Icon className="w-4 h-4 text-violet-500" strokeWidth={1.75} />}
                    <span className="leading-tight">{link.label}</span>
                  </Link>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
