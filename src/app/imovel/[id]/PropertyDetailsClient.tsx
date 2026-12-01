"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { Bed, Bath, Car, Maximize, MapPin, ChevronLeft, ChevronRight, Phone, Mail, Share2, Check, Home, Building, Layers, Calendar, DollarSign, Handshake, Sofa, ArrowLeftRight, User, BadgeCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { usePropertyDetail } from "@/hooks/use-cdn";
import { useSiteConfigContext } from "@/contexts/SiteConfigContext";
import { formatCurrency, transactionTypeLabel, whatsappUrl } from "@/lib/utils";
import { swipeStep, wrapIndex } from "@/lib/gallery";
import { buildShareUrl, copyText } from "@/lib/share";

const InfoItem = ({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }) => (
  <div className="flex items-center gap-3 p-3 bg-secondary rounded-lg">
    <Icon className="w-4 h-4 text-accent flex-shrink-0" />
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold text-foreground">{value}</p>
    </div>
  </div>
);

const PriceCard = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center gap-4 p-5 bg-accent/5 border-l-4 border-accent rounded-xl">
    <DollarSign className="w-6 h-6 text-accent flex-shrink-0" />
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold text-accent">{value}</p>
    </div>
  </div>
);

const ConditionBadge = ({ label, active }: { label: string; active: boolean }) => (
  <div className={`rounded-xl p-4 text-center ${active ? "bg-accent/10" : "bg-secondary"}`}>
    <Check className={`w-5 h-5 mx-auto mb-1 ${active ? "text-accent" : "text-muted-foreground/30"}`} />
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className={`text-sm font-semibold ${active ? "text-accent" : "text-muted-foreground"}`}>{active ? "Sim" : "Não"}</p>
  </div>
);

export function PropertyDetailsClient({ slug: propSlug }: { slug: string }) {
  const siteConfig = useSiteConfigContext();
  const pathname = usePathname();
  const [resolvedSlug, setResolvedSlug] = useState<string | undefined>(
    propSlug === "_" ? undefined : propSlug
  );

  useEffect(() => {
    if (propSlug === "_") {
      const urlSlug = pathname.split("/").filter(Boolean).pop();
      if (urlSlug && urlSlug !== "_") setResolvedSlug(urlSlug);
    }
  }, [propSlug, pathname]);

  const { data: property, isPending, isFetching } = usePropertyDetail(resolvedSlug);

  useEffect(() => {
    if (propSlug === "_" && property) {
      document.title = property.titulo;
    }
  }, [propSlug, property]);

  const [currentImage, setCurrentImage] = useState(0);
  const [formData, setFormData] = useState({ name: "", message: "" });
  const [shared, setShared] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const thumbsRef = useRef<HTMLDivElement>(null);
  const sharedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const photos = useMemo(() => {
    if (!property) return [];
    const list = property.photos?.length ? property.photos : [property.photo_urls];
    return list.filter(Boolean);
  }, [property]);
  const activeIndex = photos.length > 0 ? Math.min(currentImage, photos.length - 1) : 0;

  // Keep the active thumbnail visible. This scrolls only the strip, never the page.
  useEffect(() => {
    const strip = thumbsRef.current;
    const thumb = strip?.children[activeIndex] as HTMLElement | undefined;
    if (!strip || !thumb) return;
    strip.scrollTo({
      left: thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2,
      top: thumb.offsetTop - (strip.clientHeight - thumb.offsetHeight) / 2,
      behavior: "smooth",
    });
  }, [activeIndex]);

  // Preload the neighbour photos so a swipe shows the next image at once.
  useEffect(() => {
    if (photos.length < 2) return;
    for (const offset of [1, -1]) {
      const src = photos[wrapIndex(activeIndex + offset, photos.length)]?.full;
      if (src) {
        const img = new Image();
        img.src = src;
      }
    }
  }, [activeIndex, photos]);

  useEffect(() => () => {
    if (sharedTimerRef.current) clearTimeout(sharedTimerRef.current);
  }, []);

  const whatsappNumber = siteConfig.contact.celular.replace(/\D/g, "");

  if (!property && (isPending || isFetching)) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center pt-20">
          <div className="flex flex-col items-center gap-4">
            <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground text-sm">Carregando imóvel...</p>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center pt-20">
          <div className="text-center">
            <h1 className="font-display text-3xl font-bold text-foreground mb-4">Imóvel não encontrado</h1>
            <Link href="/">
              <Button className="btn-primary rounded-full px-8">Voltar ao Início</Button>
            </Link>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  const hasManyPhotos = photos.length > 1;
  const goToImage = (index: number) => setCurrentImage(wrapIndex(index, photos.length));
  // Functional update: quick repeated taps each advance one photo.
  const stepImage = (step: number) =>
    setCurrentImage((prev) => wrapIndex(Math.min(prev, photos.length - 1) + step, photos.length));
  const nextImage = () => stepImage(1);
  const prevImage = () => stepImage(-1);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    // Ignore pinch zoom (two fingers); track a single finger only.
    const touch = e.touches.length === 1 ? e.touches[0] : null;
    touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch || !hasManyPhotos) return;
    const step = swipeStep(touch.clientX - start.x, touch.clientY - start.y);
    if (step !== 0) stepImage(step);
  };

  const locationStr = [property.endereco.bairro, property.endereco.cidade].filter(Boolean).join(", ");
  const propertyCodeLabel = property.codigo ? `Código: ${property.codigo}` : "";
  const detailWhatsappMessage = [
    `Olá, tenho interesse no imóvel "${property.titulo}".`,
    propertyCodeLabel,
  ].filter(Boolean).join(" ");
  const formWhatsappMessage = [
    `Olá, tenho interesse no imóvel "${property.titulo}"${locationStr ? ` - ${locationStr}` : ""}.`,
    propertyCodeLabel,
  ].filter(Boolean).join(" ");
  const caixaWhatsappMessage = [
    `Olá, quero simular financiamento habitacional pela CAIXA com a Nilva Imóveis para o imóvel "${property.titulo}".`,
    propertyCodeLabel,
  ].filter(Boolean).join(" ");

  const handleShare = async () => {
    const url = buildShareUrl(window.location);

    if (await copyText(url)) {
      setShared(true);
      if (sharedTimerRef.current) clearTimeout(sharedTimerRef.current);
      sharedTimerRef.current = setTimeout(() => setShared(false), 2500);
      toast.success("Link copiado!", {
        description: "Cole no WhatsApp ou onde quiser para compartilhar o imóvel.",
      });
      return;
    }

    // Clipboard blocked: open the native share sheet, or show the link to copy by hand.
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: property.titulo, url });
      } catch {
        // The visitor closed the share sheet.
      }
      return;
    }
    window.prompt("Copie o link do imóvel:", url);
  };

  const shareLabel = shared ? "Link copiado!" : "Compartilhar";
  const ShareIcon = shared ? Check : Share2;

  return (
    <div className="property-detail detail-shell min-h-screen">
      <Header />

      <main className="detail-shell__main">
        {/* Breadcrumb */}
        <div className="container-custom detail-breadcrumb">
          <nav className="flex items-center gap-2 text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground transition-colors">Início</Link>
            <span>/</span>
            <Link href="/#imoveis" className="hover:text-foreground transition-colors">Imóveis</Link>
            <span>/</span>
            <span className="text-foreground">{property.titulo}</span>
          </nav>
        </div>

        {/* Image Gallery */}
        <section className="container-custom detail-gallery-wrap">
          <div className="detail-gallery-grid">
            {/* Main Image */}
            <div
              className="property-gallery detail-gallery-main relative aspect-[16/10] overflow-hidden group"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <img
                src={photos[activeIndex]?.full}
                alt={`${property.titulo} - Foto ${activeIndex + 1}`}
                className="w-full h-full object-cover transition-transform duration-700"
                draggable={false}
              />
              {hasManyPhotos && (
                <>
                  <button
                    type="button"
                    onClick={prevImage}
                    className="detail-gallery-nav detail-gallery-nav--prev"
                    aria-label="Foto anterior"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={nextImage}
                    className="detail-gallery-nav detail-gallery-nav--next"
                    aria-label="Próxima foto"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <span className="detail-gallery-counter" aria-live="polite">
                    {activeIndex + 1} / {photos.length}
                  </span>
                </>
              )}
              {property.tags.length > 0 && (
                <span className="absolute top-4 left-4 max-w-[calc(100%-12rem)] truncate px-4 py-1.5 bg-accent text-accent-foreground text-sm font-semibold rounded-full">
                  {property.tags[0]}
                </span>
              )}
              <button
                type="button"
                onClick={handleShare}
                className={`detail-share-button detail-share-button--overlay${shared ? " detail-share-button--copied" : ""}`}
                title="Copiar o link do imóvel"
              >
                <ShareIcon aria-hidden="true" />
                <span>{shareLabel}</span>
              </button>
            </div>

            {/* Thumbnails — every photo; horizontal strip on mobile, scrollable column on desktop */}
            <div ref={thumbsRef} className="detail-gallery-thumbs" role="group" aria-label={`Fotos do imóvel (${photos.length})`}>
              {photos.map((photo, index) => (
                <button
                  key={`${photo.full}-${index}`}
                  type="button"
                  onClick={() => goToImage(index)}
                  className={`detail-gallery-thumb${index === activeIndex ? " detail-gallery-thumb--active" : ""}`}
                  aria-label={`Ver foto ${index + 1} de ${photos.length}`}
                  aria-current={index === activeIndex ? "true" : undefined}
                >
                  <img
                    src={photo.thumb || photo.medium}
                    alt={photo.titulo || `Miniatura ${index + 1}`}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                  />
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Content */}
        <section className="container-custom detail-content">
          <div className="detail-content-grid">
            {/* Left: Details */}
            <div className="detail-main-card property-info">
              {locationStr && (
                <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
                  <MapPin className="w-4 h-4" />
                  {locationStr}
                </div>
              )}

              <h1 className="font-display text-3xl md:text-4xl font-bold text-foreground mb-2">
                {property.titulo}
              </h1>

              <div className="flex flex-wrap items-center gap-3 mb-8">
                {property.tipo && (
                  <span className="px-3 py-1 bg-accent/10 text-accent text-sm font-medium rounded-full">{property.tipo}</span>
                )}
                <span className="px-3 py-1 bg-primary/10 text-primary text-sm font-medium rounded-full">{transactionTypeLabel(property.transaction_type)}</span>
                {property.tem_condominio && property.nome_condominio && (
                  <span className="px-3 py-1 bg-secondary text-muted-foreground text-sm font-medium rounded-full">{property.nome_condominio}</span>
                )}
                {property.codigo && (
                  <span className="px-3 py-1 bg-secondary text-muted-foreground text-sm font-medium rounded-full">Cód: {property.codigo}</span>
                )}
                {property.ano_construcao > 0 && (
                  <span className="px-3 py-1 bg-secondary text-muted-foreground text-sm font-medium rounded-full">Ano {property.ano_construcao}</span>
                )}
              </div>

              {/* Cômodos */}
              {(() => {
                const comodos = [
                  { icon: Bed, value: property.quartos, label: "Quartos" },
                  { icon: Bed, value: property.suites, label: "Suítes" },
                  { icon: Bath, value: property.banheiros, label: "Banheiros" },
                  { icon: Sofa, value: property.salas, label: "Salas" },
                  { icon: Car, value: property.vagas_garagem, label: "Vagas" },
                ].filter((item) => item.value > 0);
                if (comodos.length === 0) return null;
                return (
                  <div className="mb-10">
                    <h2 className="font-display text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
                      <Home className="w-5 h-5 text-accent" />
                      Cômodos
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                      {comodos.map(({ icon: Icon, value, label }) => (
                        <div key={label} className="bg-secondary rounded-xl p-4 text-center">
                          <Icon className="w-5 h-5 mx-auto mb-2 text-accent" />
                          <p className="text-lg font-bold text-foreground">{value}</p>
                          <p className="text-xs text-muted-foreground">{label}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Áreas */}
              {(() => {
                const areas = [
                  { value: property.area_total, label: "Total" },
                  { value: property.area_construida, label: "Construída" },
                  { value: property.area_terreno, label: "Terreno" },
                ].filter((item) => item.value != null);
                if (areas.length === 0) return null;
                return (
                  <div className="mb-10">
                    <h2 className="font-display text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
                      <Maximize className="w-5 h-5 text-accent" />
                      Áreas
                    </h2>
                    <div className="detail-area-grid">
                      {areas.map(({ value, label }) => (
                        <div key={label} className="bg-secondary rounded-xl p-4 text-center">
                          <p className="text-lg font-bold text-foreground">{value}m²</p>
                          <p className="text-xs text-muted-foreground">{label}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Detalhes do Imóvel */}
              {(() => {
                const detalhes: { icon: React.ComponentType<{ className?: string }>; label: string; value: string }[] = [];
                if (property.tem_condominio || property.nome_condominio) {
                  detalhes.push({ icon: Building, label: "Condomínio", value: property.nome_condominio || "Sim" });
                }
                if (property.andares > 0) {
                  detalhes.push({ icon: Layers, label: "Andares", value: String(property.andares) });
                }
                if (property.andar != null) {
                  detalhes.push({ icon: Layers, label: "Andar", value: `${property.andar}º` });
                }
                if (property.ano_construcao > 0) {
                  detalhes.push({ icon: Calendar, label: "Ano", value: String(property.ano_construcao) });
                }
                if (detalhes.length === 0) return null;
                return (
                  <div className="mb-10">
                    <h2 className="font-display text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
                      <Building className="w-5 h-5 text-accent" />
                      Detalhes do Imóvel
                    </h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      {detalhes.map((item) => (
                        <InfoItem key={item.label} icon={item.icon} label={item.label} value={item.value} />
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Valores */}
              <div className="mb-10">
                <h2 className="font-display text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-accent" />
                  Valores
                </h2>

                {/* Preços primários */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {property.valor_venda != null && (
                    <PriceCard label="Valor de Venda" value={formatCurrency(property.valor_venda)} />
                  )}
                  {property.valor_aluguel != null && (
                    <PriceCard label="Valor do Aluguel" value={`${formatCurrency(property.valor_aluguel)}/mês`} />
                  )}
                </div>

                {/* Valores secundários */}
                {(property.valor_condominio != null || property.valor_iptu != null) && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                    {property.valor_condominio != null && (
                      <InfoItem icon={DollarSign} label="Condomínio" value={`${formatCurrency(property.valor_condominio)}/mês`} />
                    )}
                    {property.valor_iptu != null && (
                      <InfoItem icon={DollarSign} label="IPTU (anual)" value={formatCurrency(property.valor_iptu)} />
                    )}
                  </div>
                )}
              </div>

              {/* Condições */}
              {(() => {
                const tipoLower = (property.tipo || "").toLowerCase();
                const isLand = ["terreno", "chácara", "chacara", "fazenda"].includes(tipoLower);
                const isRentOnly = property.transaction_type === "aluguel";

                const items: { key: string; label: string; active: boolean; custom?: boolean }[] = [];
                if (!isRentOnly) {
                  items.push({ key: "fin", label: "Financiamento", active: property.aceita_financiamento });
                }
                items.push({ key: "per", label: "Permuta", active: property.aceita_permuta });
                if (!isLand) {
                  items.push({ key: "mob", label: "Mobiliado", active: property.mobiliado, custom: true });
                }

                if (items.length === 0) return null;
                return (
                  <div className="mb-10">
                    <h2 className="font-display text-xl font-semibold text-foreground mb-4 flex items-center gap-2">
                      <Handshake className="w-5 h-5 text-accent" />
                      Condições
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {items.map(({ key, label, active, custom }) =>
                        custom ? (
                          <div key={key} className="bg-secondary rounded-xl p-4 text-center">
                            <ArrowLeftRight className="w-5 h-5 mx-auto mb-1 text-accent" />
                            <p className="text-xs text-muted-foreground">{label}</p>
                            <p className="text-sm font-semibold text-foreground">{active ? "Sim" : "Não"}</p>
                          </div>
                        ) : (
                          <ConditionBadge key={key} label={label} active={active} />
                        )
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Descrição */}
              <div className="mb-10">
                <h2 className="font-display text-xl font-semibold text-foreground mb-4">Descrição</h2>
                <p className="text-muted-foreground leading-relaxed">{property.descricao}</p>
              </div>

              {/* Características agrupadas */}
              {property.features && (
                <div className="property-features bg-secondary rounded-xl p-6 space-y-8">
                  {property.features.caracteristicas.length > 0 && (
                    <div>
                      <h2 className="font-display text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
                        <Home className="w-5 h-5 text-accent" />
                        Características do Imóvel
                      </h2>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {property.features.caracteristicas.map((f) => (
                          <div key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Check className="w-4 h-4 text-accent flex-shrink-0" />
                            {f}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {property.features.condominio.length > 0 && (
                    <div>
                      <h2 className="font-display text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
                        <Building className="w-5 h-5 text-accent" />
                        Condomínio
                      </h2>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {property.features.condominio.map((f) => (
                          <div key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Check className="w-4 h-4 text-accent flex-shrink-0" />
                            {f}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {property.features.seguranca.length > 0 && (
                    <div>
                      <h2 className="font-display text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
                        <Layers className="w-5 h-5 text-accent" />
                        Segurança
                      </h2>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {property.features.seguranca.map((f) => (
                          <div key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Check className="w-4 h-4 text-accent flex-shrink-0" />
                            {f}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right: Contact Form + Contact Card (broker or imobiliaria) */}
            <div className="detail-sidebar lg:sticky lg:top-28 h-fit space-y-6">
              <div className="detail-price-panel">
                <p className="detail-price-panel__eyebrow">Valor do imóvel</p>
                <strong>{property.preco_formatado}</strong>
                <div className="detail-price-panel__labels">
                  <span>{transactionTypeLabel(property.transaction_type)}</span>
                  {property.aceita_permuta && <span>aceita permuta</span>}
                  {property.aceita_financiamento && <span>aceita financiamento</span>}
                </div>
                <a
                  className="detail-price-panel__whatsapp"
                  href={whatsappUrl(siteConfig.contact.celular, detailWhatsappMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Phone className="w-5 h-5" />
                  Mais informações via WhatsApp
                </a>
                <a
                  className="detail-price-panel__caixa"
                  href={whatsappUrl(siteConfig.contact.celular, caixaWhatsappMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <BadgeCheck className="w-5 h-5" />
                  Financie este imóvel pela CAIXA
                </a>
                <button
                  type="button"
                  onClick={handleShare}
                  className={`detail-share-button detail-share-button--panel${shared ? " detail-share-button--copied" : ""}`}
                >
                  <ShareIcon aria-hidden="true" />
                  <span>{shared ? "Link copiado!" : "Compartilhar este imóvel"}</span>
                </button>
                <p className="detail-price-panel__notice">
                  Os preços, disponibilidades e condições poderão ser alterados sem prévia comunicação.
                </p>
              </div>
              {/* Contact Card — broker when opted-in, otherwise the imobiliaria */}
              {siteConfig.show_broker_on_website && property.corretor ? (
                <div className="property-agent detail-contact-card bg-card rounded-2xl p-6" style={{ boxShadow: "var(--shadow-card)" }}>
                  <h3 className="font-display text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                    <User className="w-5 h-5 text-accent" />
                    Corretor Responsável
                  </h3>
                  <div className="flex items-center gap-4">
                    {property.corretor.avatar_url && (
                      <img
                        src={property.corretor.avatar_url}
                        alt={property.corretor.nome}
                        className="w-14 h-14 rounded-full object-cover"
                      />
                    )}
                    <div>
                      <p className="font-semibold text-foreground">{property.corretor.nome}</p>
                      {(property.corretor.creci || property.corretor.creci_estado) && (
                        <p className="text-xs text-muted-foreground">
                          CRECI: {property.corretor.creci}{property.corretor.creci_estado ? `/${property.corretor.creci_estado}` : ""}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="property-agent detail-contact-card bg-card rounded-2xl p-6" style={{ boxShadow: "var(--shadow-card)" }}>
                  <h3 className="font-display text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
                    <Building className="w-5 h-5 text-accent" />
                    Atendimento
                  </h3>
                  <div className="space-y-2 text-sm">
                    <p className="font-semibold text-foreground">{siteConfig.company_name}</p>
                    {siteConfig.creci && (
                      <p className="text-xs text-muted-foreground">
                        CRECI: {siteConfig.creci}{siteConfig.creci_estado ? `/${siteConfig.creci_estado}` : ""}
                      </p>
                    )}
                    {siteConfig.contact.celular && (
                      <p className="text-muted-foreground flex items-center gap-2">
                        <Phone className="w-4 h-4 text-accent" />
                        {siteConfig.contact.celular}
                      </p>
                    )}
                    {siteConfig.contact.email && (
                      <p className="text-muted-foreground flex items-center gap-2">
                        <Mail className="w-4 h-4 text-accent" />
                        {siteConfig.contact.email}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Contact Form */}
              <div className="detail-contact-card detail-contact-card--form bg-card rounded-2xl p-8" style={{ boxShadow: "var(--shadow-card)" }}>
                <h3 className="font-display text-xl font-semibold text-foreground mb-2">
                  Interessado neste imóvel?
                </h3>
                <p className="text-sm text-muted-foreground mb-6">
                  Envie uma mensagem pelo WhatsApp.
                </p>

                <form
                  className="contact-form space-y-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const name = formData.name.trim();
                    const message = formData.message.trim() || formWhatsappMessage;
                    const text = name
                      ? `Olá, meu nome é ${name}. ${message}`
                      : message;
                    const url = `https://wa.me/55${whatsappNumber}?text=${encodeURIComponent(text)}`;
                    window.open(url, "_blank");
                  }}
                >
                  <input
                    type="text"
                    placeholder="Seu nome"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-3 bg-secondary rounded-lg border border-border text-foreground placeholder:text-muted-foreground focus:border-ring outline-none text-sm"
                  />
                  <textarea
                    placeholder={formWhatsappMessage}
                    rows={4}
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    className="w-full px-4 py-3 bg-secondary rounded-lg border border-border text-foreground placeholder:text-muted-foreground focus:border-ring outline-none text-sm resize-none"
                  />
                  <Button type="submit" className="w-full btn-accent rounded-lg py-6 text-base gap-2">
                    <Phone className="w-5 h-5" />
                    Enviar pelo WhatsApp
                  </Button>
                </form>

                <div className="mt-6 pt-6 border-t border-border space-y-3">
                  <a href={whatsappUrl(siteConfig.contact.celular)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-sm text-muted-foreground hover:text-foreground transition-colors">
                    <Phone className="w-4 h-4 text-accent" />
                    {siteConfig.contact.phone}
                  </a>
                  <a href={whatsappUrl(siteConfig.contact.celular, "Olá, gostaria de mais informações.")} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-sm text-muted-foreground hover:text-foreground transition-colors">
                    <Mail className="w-4 h-4 text-accent" />
                    {siteConfig.contact.email}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
