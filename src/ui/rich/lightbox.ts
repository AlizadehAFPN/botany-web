/** The picture open over the page, if one is (see ImageViewer). */
import { create } from 'zustand';

export interface OpenImage {
  asset: string;
  caption?: string;
  /** A numbered figure: a click on a number shows its name. */
  figure?: boolean;
}

export const useLightbox = create<{ image: OpenImage | null }>(() => ({ image: null }));

export const openImage = (image: OpenImage) => useLightbox.setState({ image });
export const closeImage = () => useLightbox.setState({ image: null });
