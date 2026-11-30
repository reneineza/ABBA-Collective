'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { firstAvailableVariant } from '@/lib/catalog';
import Link from 'next/link';
import WishlistButton from './WishlistButton';
import { useCart } from '@/lib/context/CartContext';
import { formatPrice } from '@/lib/utils/formatCurrency';
import { ShoppingBag, Eye, Heart } from 'lucide-react';

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const [isHovered, setIsHovered] = useState(false);

  const mainImage = product.images && product.images.length > 0 
    ? product.images[0].image_url 
    : (product.image_url || 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?q=80&w=800');

  const hoverImage = product.images && product.images.length > 1 
    ? product.images[1].image_url 
    : mainImage;

  // Quick Add uses the first colour/size that is in stock
  const available = firstAvailableVariant(product);

  const handleQuickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (available) addItem(product, available.size, available.color, 1);
  };

  return (
    <div 
      className="group relative bg-ivory-light border border-charcoal/10 rounded-sm overflow-hidden flex flex-col justify-between transition-all duration-300 hover:shadow-card hover:border-gold/30"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Product Image Frame */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-ivory">
        
        {/* Main Product Image with Smooth Scale/Crossfade */}
        <Image
          src={isHovered ? hoverImage : mainImage}
          alt={product.name}
          fill
          sizes="(max-width: 1024px) 50vw, 25vw"
          className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
        />
        {/* The whole photo opens the product (the hover buttons below don't show on touch screens) */}
        <Link href={`/product/${product.slug}`} className="absolute inset-0" aria-label={product.name} />

        {/* Featured / Collection Badge */}
        {product.featured && (
          <span className="pointer-events-none absolute top-2 left-2 sm:top-3 sm:left-3 bg-charcoal text-ivory text-[8px] sm:text-[9px] uppercase tracking-widest sm:tracking-luxurious px-2 sm:px-2.5 py-1 font-medium rounded-sm border border-gold/30 shadow-sm">
            ✦ Signature
          </span>
        )}

        {/* Wishlist Floating Button */}
        <div className="absolute top-2 right-2 sm:top-3 sm:right-3 z-10">
          <WishlistButton productId={product.id} />
        </div>

        {/* Quick Add Overlay Drawer (Slide-up on hover) */}
        <div className="hidden lg:flex absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-charcoal/80 via-charcoal/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 items-center gap-2">
          <button
            onClick={handleQuickAdd}
            disabled={!available}
            className="flex-1 py-2.5 bg-gold text-charcoal text-[11px] uppercase tracking-widest font-bold flex items-center justify-center gap-1.5 hover:bg-ivory transition-colors shadow-md disabled:bg-ivory/80 disabled:text-charcoal/50 disabled:cursor-not-allowed"
          >
            <ShoppingBag size={14} /> {available ? 'Quick Add' : 'Sold Out'}
          </button>
          
          <Link
            href={`/product/${product.slug}`}
            className="p-2.5 bg-ivory/90 text-charcoal hover:text-gold transition-colors rounded-sm shadow-md"
            title="View Product Story"
          >
            <Eye size={15} />
          </Link>
        </div>
      </div>

      {/* Product Info Content */}
      <div className="p-3 sm:p-4 space-y-2 flex-grow flex flex-col justify-between">
        <div className="space-y-1">
          <span className="text-[9px] sm:text-[10px] uppercase tracking-widest text-gold font-semibold block truncate">
            {product.category || 'Garment'}
          </span>
          
          <Link href={`/product/${product.slug}`} className="block group-hover:text-gold transition-colors">
            <h3 className="font-serif-luxury text-base sm:text-lg font-bold text-charcoal leading-tight">
              {product.name}
            </h3>
          </Link>

          {product.tagline && (
            <p className="hidden sm:block text-[11px] text-charcoal/60 line-clamp-1 italic font-light">
              "{product.tagline}"
            </p>
          )}
        </div>

        {/* Price & Variant Stock Indicator */}
        <div className="pt-2 border-t border-charcoal/10 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <span className="font-bold text-charcoal text-xs sm:text-sm tracking-wide">
            {product.sale && (
              <span className="block sm:inline sm:mr-2 text-charcoal/40 line-through font-normal text-[11px] sm:text-xs">{formatPrice(product.list_price)}</span>
            )}
            {formatPrice(product.price)}
            {product.sale && (
              <span className="ml-1.5 sm:ml-2 text-[10px] font-semibold text-red-700 bg-red-700/10 px-1.5 py-0.5 rounded-sm">-{product.sale.percent_off}%</span>
            )}
          </span>

          <span className="text-[9px] sm:text-[10px] uppercase tracking-wider text-charcoal/50 font-medium">
            {!available ? 'Sold Out' : `${product.colors.length} ${product.colors.length === 1 ? 'Colour' : 'Colours'}`}
          </span>
        </div>
      </div>
    </div>
  );
}
