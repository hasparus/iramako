// og:image karty produktu, 1200×630, renderowany przy buildzie (src/lib/og.tsx).
import type { APIRoute, GetStaticPaths } from "astro";
import { products, type Product } from "../../../data/products";
import { renderOg } from "../../../lib/og";

export const getStaticPaths = (() =>
  products.map((product) => ({
    params: { slug: product.slug },
    props: { product },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) => renderOg(props.product as Product);
