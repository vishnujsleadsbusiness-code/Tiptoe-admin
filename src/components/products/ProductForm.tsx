"use client";
/* eslint-disable @typescript-eslint/no-unused-vars -- phase 1: the 3D model and Product status sections are commented out; their state and handlers are kept so they can be restored by uncommenting. */

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Boxes,
  FileBox,
  ImageIcon,
  IndianRupee,
  Link2,
  Info,
  Plus,
  Save,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
  // SlidersHorizontal, // Attributes card removed
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ChipSelect,
  ColorPicker,
  Field,
  Img,
  Input,
  MultiImageUpload,
  PageHeader,
  Select,
  Switch,
  // Textarea, // Description field removed
} from "@/components/ui";
import { COLOR_OPTIONS, GENDERS, KIDS_SIZE_OPTIONS, /* MATERIALS, SHOE_TYPES, */ SIZE_OPTIONS } from "@/data/constants"; // MATERIALS, SHOE_TYPES: Attributes card removed
import { useCurrency } from "@/hooks/useCurrency";
import { logActivity } from "@/store/actions";
import { useBrandStore, useCategoryStore, useProductStore } from "@/store/entities";
import { toast } from "@/store/ui";
import type { ColorOption, Gender, Model3D, Product } from "@/types";
import { cn } from "@/utils/cn";
import { formatBytes, sleep, slugify, uid, uniqueSlug } from "@/utils/helpers";
import { rollUp, splitLegacy, type VariantStock } from "@/utils/variants";
import { DEMO_MODEL, ModelPreview } from "./ModelViewer";

/* ---------------- Schema ---------------- */

const baseSchema = z
  .object({
    name: z.string().trim().min(3, "Name must be at least 3 characters").max(80, "Keep the name under 80 characters"),
    slug: z
      .string()
      .trim()
      .min(3, "Slug must be at least 3 characters")
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens only"),
    sku: z
      .string()
      .trim()
      .min(3, "SKU must be at least 3 characters")
      .max(32, "SKU is too long")
      .regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers and hyphens only"),
    brandId: z.string().min(1, "Select a brand"),
    categoryId: z.string().min(1, "Select a category"),
    // description: z.string().trim().min(30, "Description should be at least 30 characters").max(2000, "Description is too long"), // Description field removed
    description: z.string().trim().max(2000, "Description is too long"),
    costPrice: z.number({ error: "Enter the original price" }).positive("Original price must be greater than 0").max(1_000_000, "Price looks too high"),
    price: z.number({ error: "Enter the sale price" }).positive("Price must be greater than 0").max(1_000_000, "Price looks too high"),
    discountPrice: z.number({ error: "Enter a valid amount" }).positive("Discount price must be greater than 0").optional(),
    taxPercent: z.number({ error: "Enter tax percentage" }).min(0, "Tax can't be negative").max(28, "Max GST slab is 28%"),
    lowStockThreshold: z.number({ error: "Enter a threshold" }).int("Whole numbers only").min(0, "Can't be negative").max(1000),
    // material: z.string().min(1, "Select a material"), // Attributes card removed: material is optional
    material: z.string(),
    gender: z.enum(GENDERS, { error: "Select a gender" }),
    // shoeType: z.string().min(1, "Select a shoe type"), // Attributes card removed: shoe type is optional
    shoeType: z.string(),
    status: z.enum(["draft", "published"]),
    active: z.boolean(),
    featured: z.boolean(),
    newArrival: z.boolean(),
    bestSeller: z.boolean(),
  })
  .refine((v) => v.discountPrice === undefined || v.discountPrice < v.price, {
    message: "Discount price must be lower than the sale price",
    path: ["discountPrice"],
  });

type FormValues = z.infer<typeof baseSchema>;

const sizeOptionsFor = (g: Gender) => (g === "Kids" ? KIDS_SIZE_OPTIONS : SIZE_OPTIONS);

/** Next free "SV-NEW-####" SKU, deterministic for a given catalog. */
function suggestSku(products: Product[]) {
  const taken = new Set(products.map((p) => p.sku.toUpperCase()));
  let n = 1001 + products.length;
  while (taken.has(`SV-NEW-${n}`)) n++;
  return `SV-NEW-${n}`;
}

/* ---------------- Component ---------------- */

export function ProductForm({ product }: { product?: Product }) {
  const isEdit = Boolean(product);
  const router = useRouter();
  const fmt = useCurrency();
  const products = useProductStore((s) => s.items);
  const addProduct = useProductStore((s) => s.add);
  const updateProduct = useProductStore((s) => s.update);
  const brands = useBrandStore((s) => s.items);
  const categories = useCategoryStore((s) => s.items);

  // Non-RHF state (media + variant maps)
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [thumbnail, setThumbnail] = useState<string>(product?.thumbnail ?? "");
  const [model, setModel] = useState<Model3D | null>(product?.model3d ?? null);
  const [modelUrl, setModelUrl] = useState("");
  const [modelError, setModelError] = useState<string | null>(null);
  // const [sizes, setSizes] = useState<string[]>(product?.sizes ?? SIZE_OPTIONS.slice(2, 8));
  // const [colors, setColors] = useState<string[]>(product?.colors.map((c) => c.name) ?? ["Black", "White"]);
  // const [sizeStock, setSizeStock] = useState<Record<string, number>>(product?.sizeStock ?? {});
  // const [colorStock, setColorStock] = useState<Record<string, number>>(product?.colorStock ?? {});
  // New products start with no size and no colour picked (both are optional).
  const [sizes, setSizes] = useState<string[]>(product?.sizes ?? []);
  /** Direct total stock used when no size/colour stock counts are entered. */
  const [manualStock, setManualStock] = useState<number>(product?.stock ?? 0);
  /** Direct stock per size when a size has no colours selected. */
  const [sizeOnlyStock, setSizeOnlyStock] = useState<Record<string, number>>(product?.sizeStock ?? {});
  /** Selected colours and stock when no sizes are selected (colour-only products). */
  const [standaloneColors, setStandaloneColors] = useState<string[]>(() =>
    product && product.sizes.length === 0 ? product.colors.map((c) => c.name) : [],
  );
  const [colorOnlyStock, setColorOnlyStock] = useState<Record<string, number>>(product?.colorStock ?? {});
  /** Colours and stock for each size: { "8": { Red: 10 } }. Size totals and colour totals are worked out from it. */
  const [variantStock, setVariantStock] = useState<VariantStock>(() =>
    product
      ? (product.variantStock ??
        (product.sizes.length > 0 && product.colors.length > 0
          ? splitLegacy(product.sizes, product.colors.map((c) => c.name), product.sizeStock, product.colorStock)
          : {}))
      : {},
  );
  /** Older product with several colours: the colour split per size was guessed from its totals. */
  const legacySplit = !!product && !product.variantStock && product.sizes.length > 0 && product.colors.length > 1;
  /** Colours added on this form (beyond the preset list and colours other products use). */
  const [customColors, setCustomColors] = useState<ColorOption[]>(product?.colors ?? []);
  const [newColor, setNewColor] = useState({ name: "", hex: "#2563EB" });
  /** What is typed in the hex box (may be half-typed); the swatch follows it once it is a valid code. */
  const [hexText, setHexText] = useState("#2563EB");
  const [newColorError, setNewColorError] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [attempted, setAttempted] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const totalStockRef = useRef<HTMLInputElement>(null);

  const otherSkus = useMemo(
    () => new Set(products.filter((p) => p.id !== product?.id).map((p) => p.sku.toUpperCase())),
    [products, product?.id],
  );
  const otherSlugs = useMemo(() => new Set(products.filter((p) => p.id !== product?.id).map((p) => p.slug)), [products, product?.id]);

  const schema = useMemo(
    () =>
      baseSchema.superRefine((v, ctx) => {
        if (otherSkus.has(v.sku.trim().toUpperCase())) ctx.addIssue({ code: "custom", message: "This SKU is already used by another product", path: ["sku"] });
        if (otherSlugs.has(v.slug.trim())) ctx.addIssue({ code: "custom", message: "This slug is already in use", path: ["slug"] });
      }),
    [otherSkus, otherSlugs],
  );

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: product
      ? {
          name: product.name,
          slug: product.slug,
          sku: product.sku,
          brandId: product.brandId,
          categoryId: product.categoryId,
          description: product.description,
          costPrice: product.costPrice,
          price: product.price,
          discountPrice: product.discountPrice ?? undefined,
          taxPercent: product.taxPercent,
          lowStockThreshold: product.lowStockThreshold,
          material: product.material,
          gender: product.gender,
          shoeType: product.shoeType,
          status: product.status,
          active: product.active,
          featured: product.featured,
          newArrival: product.newArrival,
          bestSeller: product.bestSeller,
        }
      : {
          name: "",
          slug: "",
          sku: suggestSku(products),
          brandId: "",
          categoryId: "",
          description: "",
          costPrice: undefined as unknown as number,
          price: undefined as unknown as number,
          discountPrice: undefined,
          taxPercent: 0, // GST defaults to 0%
          lowStockThreshold: 10,
          material: "",
          gender: "Men",
          shoeType: "",
          status: "published", // phase 1: no drafts, new products are live
          active: true,
          featured: false,
          newArrival: true,
          bestSeller: false,
        },
  });

  const [price, discountPrice, taxPercent, gender, nameValue, skuValue, status, active, featured, newArrival, bestSeller, costPrice] = useWatch({
    control,
    name: ["price", "discountPrice", "taxPercent", "gender", "name", "sku", "status", "active", "featured", "newArrival", "bestSeller", "costPrice"],
  });

  /* ----- derived ----- */
  const colorOptions = useMemo(() => {
    const seen = new Set<string>();
    const out: ColorOption[] = [];
    for (const c of [...COLOR_OPTIONS, ...products.flatMap((p) => p.colors ?? []), ...customColors]) {
      const k = c.name.trim().toLowerCase();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(c);
    }
    return out;
  }, [products, customColors]);
  const sizeOptions = sizeOptionsFor(gender);
  const activeSizes = sizeOptions.filter((s) => sizes.includes(s));
  // Colours of the product = colours picked inside sizes, or standalone colours when no sizes are selected.
  const colors = activeSizes.length > 0
    ? colorOptions.map((c) => c.name).filter((n) => activeSizes.some((s) => n in (variantStock[s] ?? {})))
    : colorOptions.map((c) => c.name).filter((n) => standaloneColors.includes(n));
  const { sizeStock, colorStock } =
    activeSizes.length > 0
      ? rollUp(variantStock, activeSizes, colors, sizeOnlyStock)
      : {
          sizeStock: {} as Record<string, number>,
          colorStock: Object.fromEntries(colors.map((c) => [c, colorOnlyStock[c] ?? 0])),
        };
  const setSizeColors = (size: string, names: string[]) => {
    const prevRow = variantStock[size] ?? {};
    const prevKeys = Object.keys(prevRow);
    // Carry over direct size stock when picking the first colour, and back when clearing all colours.
    if (prevKeys.length === 0 && names.length === 1 && (sizeOnlyStock[size] ?? 0) > 0) {
      setVariantStock((vs) => ({ ...vs, [size]: { [names[0]]: sizeOnlyStock[size] ?? 0 } }));
      return;
    }
    if (prevKeys.length > 0 && names.length === 0) {
      const prevSum = prevKeys.reduce((a, k) => a + (prevRow[k] ?? 0), 0);
      if (prevSum > 0) setSizeOnlyStock((m) => ({ ...m, [size]: prevSum }));
    }
    setVariantStock((vs) => {
      const row = vs[size] ?? {};
      return { ...vs, [size]: Object.fromEntries(names.map((n) => [n, row[n] ?? 0])) };
    });
  };
  const setVariantQty = (size: string, color: string, n: number) => setVariantStock((vs) => ({ ...vs, [size]: { ...(vs[size] ?? {}), [color]: n } }));
  const addColor = () => {
    const name = newColor.name.trim().replace(/\s+/g, " ");
    if (!name) return setNewColorError("Enter a colour name");
    if (name.length > 24) return setNewColorError("Keep it under 24 characters");
    const existing = colorOptions.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      setNewColorError(`"${existing.name}" is already in the list: pick it above`);
      return;
    }
    setCustomColors((c) => [...c, { name, hex: newColor.hex.toUpperCase() }]);
    setNewColor((n) => ({ ...n, name: "" }));
    setNewColorError(null);
  };
  const variantTotal =
    activeSizes.length > 0
      ? activeSizes.reduce((a, s) => a + (sizeStock[s] ?? 0), 0)
      : colors.reduce((a, c) => a + (colorStock[c] ?? 0), 0);
  const usingVariantStock = variantTotal > 0;
  const totalStock = usingVariantStock ? variantTotal : manualStock;
  const colorTotal = colors.reduce((a, c) => a + (colorStock[c] ?? 0), 0);
  const switchToDirectTotalStock = () => {
    setManualStock(variantTotal);
    setSizeOnlyStock({});
    setColorOnlyStock({});
    setVariantStock((vs) =>
      Object.fromEntries(
        Object.entries(vs).map(([s, row]) => [s, Object.fromEntries(Object.keys(row).map((c) => [c, 0]))]),
      ),
    );
    setTimeout(() => totalStockRef.current?.focus(), 0);
  };
  const numPrice = typeof price === "number" ? price : price === "" || price == null ? NaN : Number(price);
  const numDiscount = typeof discountPrice === "number" ? discountPrice : discountPrice === "" || discountPrice == null ? NaN : Number(discountPrice);
  const numCost = typeof costPrice === "number" ? costPrice : costPrice === "" || costPrice == null ? NaN : Number(costPrice);
  const selling = Number.isFinite(numDiscount) && numDiscount ? numDiscount : Number.isFinite(numPrice) ? numPrice : 0;
  const taxAmount = (selling * (Number.isFinite(taxPercent) ? taxPercent : 0)) / 100;
  const cost = Number.isFinite(numCost) && numCost > 0 ? numCost : 0;
  const profit = selling - cost;
  const margin = selling > 0 && cost > 0 ? (profit / selling) * 100 : 0;

  // Images, sizes, and colours are all optional.
  const extraErrors = {
    images: undefined as string | undefined,
    sizes: undefined as string | undefined,
    colors: undefined as string | undefined,
    colorStock: undefined as string | undefined,
  };
  const hasExtraErrors = Object.values(extraErrors).some(Boolean);

  /* ----- model handlers ----- */
  const onModelFile = (file?: File) => {
    setModelError(null);
    if (!file) return;
    if (!/\.(glb|gltf)$/i.test(file.name)) {
      setModelError("Only .glb or .gltf files are supported");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setModelError("Model must be under 50 MB");
      return;
    }
    setModel({ name: file.name, size: file.size, url: URL.createObjectURL(file) });
    toast.info("3D model attached", "Local files preview for this session only. Use a hosted URL to persist.");
  };

  const attachUrl = () => {
    const url = modelUrl.trim();
    if (!/^https?:\/\/.+/i.test(url)) {
      setModelError("Enter a valid http(s) URL to a .glb or .gltf file");
      return;
    }
    setModelError(null);
    const name = decodeURIComponent(url.split("/").pop()?.split("?")[0] || "model.glb");
    setModel({ name, url });
    setModelUrl("");
    toast.success("3D model linked", name);
  };

  /* ----- submit ----- */
  const onValid = async (v: FormValues) => {
    setAttempted(true);
    if (hasExtraErrors) {
      toast.error("Please fix the highlighted fields", Object.values(extraErrors).filter(Boolean).join(" · "));
      return;
    }
    await sleep(500);
    const now = new Date().toISOString();
    const savedSizes = activeSizes;
    const savedColors = colorOptions.filter((c) => colors.includes(c.name));
    let sizeMap: Record<string, number> = {};
    let colorMap: Record<string, number> = {};
    let savedVariants: VariantStock | undefined = undefined;
    let savedStock = manualStock;

    if (savedSizes.length > 0 && savedColors.length > 0) {
      savedVariants = Object.fromEntries(savedSizes.map((s) => [s, { ...(variantStock[s] ?? {}) }]));
      const totals = rollUp(savedVariants, savedSizes, colors, sizeOnlyStock);
      sizeMap = totals.sizeStock;
      colorMap = totals.colorStock;
      savedStock = totals.stock > 0 ? totals.stock : manualStock;
    } else if (savedSizes.length > 0) {
      sizeMap = Object.fromEntries(savedSizes.map((s) => [s, sizeOnlyStock[s] ?? 0]));
      const sum = Object.values(sizeMap).reduce((a, b) => a + b, 0);
      savedStock = sum > 0 ? sum : manualStock;
    } else if (savedColors.length > 0) {
      colorMap = Object.fromEntries(colors.map((c) => [c, colorOnlyStock[c] ?? 0]));
      const sum = Object.values(colorMap).reduce((a, b) => a + b, 0);
      savedStock = sum > 0 ? sum : manualStock;
    }

    const payload = {
      name: v.name.trim(),
      slug: v.slug.trim(),
      sku: v.sku.trim().toUpperCase(),
      brandId: v.brandId,
      categoryId: v.categoryId,
      description: v.description.trim(),
      costPrice: v.costPrice,
      price: v.price,
      discountPrice: v.discountPrice ?? null,
      taxPercent: v.taxPercent,
      images,
      thumbnail: thumbnail && images.includes(thumbnail) ? thumbnail : (images[0] ?? ""),
      model3d: model,
      sizes: savedSizes,
      colors: savedColors,
      sizeStock: sizeMap,
      colorStock: colorMap,
      variantStock: savedVariants,
      stock: savedStock,
      lowStockThreshold: v.lowStockThreshold,
      material: v.material,
      gender: v.gender,
      shoeType: v.shoeType,
      status: v.status,
      active: v.active,
      featured: v.featured,
      newArrival: v.newArrival,
      bestSeller: v.bestSeller,
    } satisfies Partial<Product>;

    if (product) {
      updateProduct(product.id, { ...payload, updatedAt: now });
      logActivity("product", `Product “${payload.name}” was updated`);
      toast.success("Product updated", payload.name);
      router.push(`/products/${product.id}`);
    } else {
      const id = uid("prd_");
      addProduct({ ...payload, id, sold: 0, rating: 0, createdAt: now, updatedAt: now });
      logActivity("product", `Product “${payload.name}” was created`);
      toast.success("Product created successfully", `${payload.name} is now live.`, { position: "top" });
      reset({
        name: "",
        slug: "",
        sku: suggestSku(useProductStore.getState().items),
        brandId: "",
        categoryId: "",
        description: "",
        costPrice: "" as unknown as number,
        price: "" as unknown as number,
        discountPrice: undefined,
        taxPercent: 0,
        lowStockThreshold: 10,
        material: "",
        gender: "Men",
        shoeType: "",
        status: "published",
        active: true,
        featured: false,
        newArrival: true,
        bestSeller: false,
      });
      setImages([]);
      setThumbnail("");
      setModel(null);
      setModelUrl("");
      setModelError(null);
      setSizes([]);
      setManualStock(0);
      setSizeOnlyStock({});
      setStandaloneColors([]);
      setColorOnlyStock({});
      setVariantStock({});
      setCustomColors([]);
      setNewColor({ name: "", hex: "#2563EB" });
      setHexText("#2563EB");
      setNewColorError(null);
      setSlugTouched(false);
      setAttempted(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const onInvalid = () => {
    setAttempted(true);
    toast.error("Please fix the highlighted fields", "Some required information is missing or invalid.");
  };

  const showExtra = attempted || isSubmitted;
  const cancel = () => router.push(product ? `/products/${product.id}` : "/products");

  return (
    <form id="product-form" onSubmit={handleSubmit(onValid, onInvalid)} noValidate>
      <PageHeader
        title={isEdit ? "Edit Product" : "Add Product"}
        description={isEdit ? `Update details for ${product?.name}.` : "Create a new product for your catalog."}
        actions={
          <>
            <Button variant="ghost" onClick={cancel}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting} icon={<Save className="h-4 w-4" />}>
              {isEdit ? "Save changes" : "Create product"}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* ============ Main column ============ */}
        <div className="space-y-6">
          {/* Basic info */}
          <Card>
            <CardHeader icon={<Info />} title="Basic information" description="Name, identifiers and catalog placement." />
            <CardBody className="grid gap-5 sm:grid-cols-2">
              <Field label="Product name" htmlFor="name" error={errors.name?.message ?? errors.slug?.message /* slug field is hidden: show its problems here */} required className="sm:col-span-2">
                <Input
                  id="name"
                  placeholder="e.g. Pulse Runner 5"
                  error={!!errors.name}
                  {...register("name", {
                    onChange: (e) => {
                      // if (!slugTouched) setValue("slug", slugify(e.target.value), { shouldValidate: isSubmitted });
                      if (!slugTouched) setValue("slug", uniqueSlug(e.target.value, otherSlugs, "product", 3), { shouldValidate: isSubmitted });
                    },
                  })}
                />
              </Field>
              {/* Slug field hidden: the slug is made from the product name automatically (still saved to the API).
              <Field
                label="Slug"
                htmlFor="slug"
                error={errors.slug?.message}
                hint={slugTouched ? "Custom slug" : "Auto-generated from name"}
                required
                action={
                  slugTouched ? (
                    <button
                      type="button"
                      className="text-[11px] font-medium text-accent hover:underline"
                      onClick={() => {
                        setSlugTouched(false);
                        setValue("slug", slugify(nameValue ?? ""), { shouldValidate: isSubmitted });
                      }}
                    >
                      Regenerate
                    </button>
                  ) : undefined
                }
              >
                <Input id="slug" prefix="/" placeholder="pulse-runner-5" error={!!errors.slug} {...register("slug", { onChange: () => setSlugTouched(true) })} />
              </Field>
              */}
              {/* SKU is generated automatically and can't be edited. */}
              <Field label="SKU" htmlFor="sku" error={errors.sku?.message} hint="Generated automatically" required>
                <Input id="sku" readOnly tabIndex={-1} className="cursor-default font-mono uppercase text-muted" error={!!errors.sku} {...register("sku")} />
              </Field>
              <Field label="Brand" htmlFor="brandId" error={errors.brandId?.message} required>
                <Select
                  id="brandId"
                  error={!!errors.brandId}
                  placeholder="Select brand"
                  options={brands.map((b) => ({ label: b.active ? b.name : `${b.name} (inactive)`, value: b.id }))}
                  {...register("brandId")}
                />
              </Field>
              <Field label="Category" htmlFor="categoryId" error={errors.categoryId?.message} required>
                <Select
                  id="categoryId"
                  error={!!errors.categoryId}
                  placeholder="Select category"
                  options={categories.map((c) => ({ label: c.active ? c.name : `${c.name} (inactive)`, value: c.id }))}
                  {...register("categoryId")}
                />
              </Field>
              {/* Gender: moved here from the removed Attributes card (it sets the size list: UK or Kids). */}
              <Field label="Gender" htmlFor="gender" error={errors.gender?.message} required>
                <Select
                  id="gender"
                  error={!!errors.gender}
                  options={GENDERS.map((g) => ({ label: g, value: g }))}
                  {...register("gender", {
                    onChange: (e) => {
                      const next = sizeOptionsFor(e.target.value as Gender);
                      setSizes((cur) => cur.filter((s) => next.includes(s)));
                    },
                  })}
                />
              </Field>
              {/* Description removed (not needed). New products save an empty description; editing keeps any old one.
              <Field label="Description" htmlFor="description" error={errors.description?.message} required className="sm:col-span-2">
                <Textarea
                  id="description"
                  rows={5}
                  placeholder="Describe materials, comfort, fit and what makes this shoe special…"
                  error={!!errors.description}
                  {...register("description")}
                />
              </Field>
              */}
            </CardBody>
          </Card>

          {/* Pricing */}
          <Card>
            <CardHeader icon={<IndianRupee />} title="Pricing" description="All prices in INR (₹). GST is added at the POS. The original price is private: it is only used for profit." />
            <CardBody>
              <div className="grid gap-5 sm:grid-cols-2" /* was sm:grid-cols-3 with Discount price (and sm:grid-cols-2 xl:grid-cols-4 with the GST dropdown) */>
                <Field label="Original price" htmlFor="costPrice" error={errors.costPrice?.message} hint="What you paid per pair" required>
                  <Input
                    id="costPrice"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    prefix="₹"
                    placeholder="0"
                    error={!!errors.costPrice}
                    {...register("costPrice", {
                      setValueAs: (v) => (v === "" || v === null || v === undefined ? NaN : Number(v)),
                      onChange: (e) => {
                        e.target.value = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
                      },
                    })}
                  />
                </Field>
                <Field label="Sale price" htmlFor="price" error={errors.price?.message} hint="MRP shown to customers" required>
                  <Input
                    id="price"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    prefix="₹"
                    placeholder="0"
                    error={!!errors.price}
                    {...register("price", {
                      setValueAs: (v) => (v === "" || v === null || v === undefined ? NaN : Number(v)),
                      onChange: (e) => {
                        e.target.value = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
                      },
                    })}
                  />
                </Field>
                {/* Discount price removed (not needed). New products have no discount; the sale price is the selling price.
                <Field label="Discount price" htmlFor="discountPrice" error={errors.discountPrice?.message} hint="Leave empty for no discount">
                  <Input
                    id="discountPrice"
                    type="number"
                    min={0}
                    step="1"
                    prefix="₹"
                    placeholder="—"
                    error={!!errors.discountPrice}
                    {...register("discountPrice", { setValueAs: (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)) })}
                  />
                </Field>
                */}
                {/* GST is picked on the POS payment summary, so products have no GST dropdown; new products save 0%.
                <Field label="Tax (GST %)" htmlFor="taxPercent" error={errors.taxPercent?.message} required>
                  <Select id="taxPercent" error={!!errors.taxPercent} {...register("taxPercent", { valueAsNumber: true })}>
                    {[0, 5, 12, 18, 28].map((t) => (
                      <option key={t} value={t}>
                        {t}%
                      </option>
                    ))}
                  </Select>
                </Field>
                */}
              </div>
              {/* Was 5 stats (xl:grid-cols-5) including Tax and Final price incl. tax. */}
              <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-line bg-bg/40 p-4" /* was sm:grid-cols-3 with Customer saves */>
                <PriceStat label="Selling price" value={fmt(selling)} />
                <PriceStat label="Profit per pair" value={cost ? `${fmt(profit)} · ${margin.toFixed(0)}%` : "—"} tone={cost ? (profit < 0 ? "danger" : "success") : undefined} />
                {/* <PriceStat label={`Tax (${Number.isFinite(taxPercent) ? taxPercent : 0}%)`} value={fmt(taxAmount, { decimals: 2 })} /> */}
                {/* <PriceStat label="Final price incl. tax" value={fmt(selling + taxAmount, { decimals: 2 })} accent /> */}
                {/* <PriceStat label="Customer saves" value={savings ? `${savings.toFixed(0)}%` : "—"} /> */}
              </div>
            </CardBody>
          </Card>

          {/* Media */}
          <Card>
            <CardHeader icon={<ImageIcon />} title="Product media" description="Images and thumbnail (optional)." />
            <CardBody className="space-y-6">
              <Field
                label="Product images (optional)"
                hint="Optional. Up to 8 images. Hover an image and click ★ to set it as the thumbnail."
              >
                <MultiImageUpload value={images} onChange={setImages} thumbnail={thumbnail} onThumbnailChange={setThumbnail} />
              </Field>

              {/* Phase 1: 3D model upload is hidden (code kept).
              <div className="border-t border-line pt-6">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium tracking-wide text-muted">3D model (GLB / GLTF)</p>
                    <p className="text-[11px] text-subtle">Powers the interactive 3D viewer on the storefront.</p>
                  </div>
                  {model && (
                    <Button variant="ghost" size="sm" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setModel(null)}>
                      Remove
                    </Button>
                  )}
                </div>
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line bg-bg/40 p-4 text-left transition-colors hover:border-accent/50"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card-2 text-accent">
                        <Upload className="h-4.5 w-4.5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-fg">Select GLB / GLTF file</span>
                        <span className="block text-[11px] text-subtle">Max 50 MB · previews for this session only</span>
                      </span>
                    </button>
                    <input
                      ref={fileRef}
                      type="file"
                      accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
                      className="hidden"
                      onChange={(e) => {
                        onModelFile(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <Input
                          value={modelUrl}
                          onChange={(e) => setModelUrl(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              attachUrl();
                            }
                          }}
                          placeholder="https://…/model.glb"
                          leftIcon={<Link2 />}
                          aria-label="3D model URL"
                        />
                      </div>
                      <Button variant="secondary" onClick={attachUrl} disabled={!modelUrl.trim()}>
                        Attach
                      </Button>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<Sparkles className="h-3.5 w-3.5" />}
                      onClick={() => {
                        setModel(DEMO_MODEL);
                        setModelError(null);
                        toast.success("Demo model attached");
                      }}
                    >
                      Use demo model
                    </Button>
                    {modelError && <p className="text-xs text-danger">{modelError}</p>}
                    {model && (
                      <div className="flex items-center gap-3 rounded-xl border border-line bg-card-2/50 p-3">
                        <FileBox className="h-5 w-5 shrink-0 text-accent" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm text-fg">{model.name}</p>
                          <p className="truncate text-[11px] text-subtle">
                            {model.size ? formatBytes(model.size) : "Remote URL"}
                            {model.url.startsWith("blob:") && " · local file, won't persist after refresh"}
                          </p>
                        </div>
                        <button type="button" onClick={() => setModel(null)} className="rounded-md p-1 text-subtle hover:text-danger" aria-label="Remove model">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <ModelPreview model={model} className="aspect-[4/3] lg:aspect-auto lg:min-h-64" />
                </div>
              </div>
              */}
            </CardBody>
          </Card>

          {/* Inventory */}
          <Card>
            <CardHeader
              icon={<Boxes />}
              title="Inventory"
              description="Enter total stock directly, or optionally set stock by size and colour."
              action={
                <Badge tone={totalStock === 0 ? "danger" : "accent"}>
                  Total stock: <span className="font-semibold">{totalStock}</span>
                </Badge>
              }
            />
            <CardBody className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-3">
                <Field label="SKU">
                  <Input value={skuValue ?? ""} readOnly className="font-mono uppercase text-muted" aria-label="SKU (read only)" />
                </Field>
                <Field
                  label="Total stock"
                  htmlFor="totalStock"
                  hint={usingVariantStock ? "Auto-sum of size/colour stock" : "Enter total stock, or set size/colour stock below"}
                  action={
                    usingVariantStock ? (
                      <button
                        type="button"
                        onClick={switchToDirectTotalStock}
                        className="cursor-pointer text-[11px] font-medium text-accent hover:underline"
                      >
                        Edit directly
                      </button>
                    ) : undefined
                  }
                >
                  {usingVariantStock ? (
                    <Input id="totalStock" value={variantTotal} readOnly className="text-muted" aria-label="Total stock (auto-calculated)" />
                  ) : (
                    <Input
                      ref={totalStockRef}
                      id="totalStock"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="0"
                      value={manualStock === 0 ? "" : String(manualStock)}
                      onChange={(e) => {
                        const d = e.target.value.replace(/\D/g, "");
                        setManualStock(d ? Number(d) : 0);
                      }}
                      aria-label="Total stock"
                    />
                  )}
                </Field>
                <Field label="Low stock threshold" htmlFor="lowStockThreshold" error={errors.lowStockThreshold?.message} required>
                  <Input
                    id="lowStockThreshold"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="10"
                    error={!!errors.lowStockThreshold}
                    {...register("lowStockThreshold", {
                      setValueAs: (v) => (v === "" || v === null || v === undefined ? NaN : Number(v)),
                      onChange: (e) => {
                        e.target.value = e.target.value.replace(/\D/g, "");
                      },
                    })}
                  />
                </Field>
              </div>

              <Field label={`Available sizes (${gender === "Kids" ? "Kids" : "UK"}) — optional`} hint="Leave empty if this product does not need sizes.">
                <ChipSelect options={sizeOptions.map((s) => ({ label: s, value: s }))} value={sizes} onChange={setSizes} />
              </Field>

              {/* Each size: optional stock directly, or pick colours and enter stock per colour. */}
              {activeSizes.length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-medium tracking-wide text-muted">Size stock &amp; optional colours</p>
                  {legacySplit && (
                    <p className="rounded-xl border border-line bg-bg/40 p-3 text-xs leading-relaxed text-muted">
                      This product kept stock per size and per colour separately. The colour split below was filled in from those totals: please check it before saving.
                    </p>
                  )}
                  {activeSizes.map((s) => {
                    const row = variantStock[s] ?? {};
                    const chosen = colorOptions.filter((c) => c.name in row);
                    const pairs = chosen.length > 0 ? chosen.reduce((a, c) => a + (row[c.name] ?? 0), 0) : (sizeOnlyStock[s] ?? 0);
                    return (
                      <div key={s} data-size-block={s} className="rounded-xl border border-line bg-bg/30 p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-fg">Size {s}</p>
                          <span className="text-xs tabular-nums text-muted">{pairs} pairs</span>
                        </div>
                        {chosen.length === 0 && (
                          <div className="mb-3 max-w-44">
                            <StockInput
                              label={`Size ${s}`}
                              value={sizeOnlyStock[s] ?? 0}
                              onChange={(n) => setSizeOnlyStock((m) => ({ ...m, [s]: n }))}
                            />
                          </div>
                        )}
                        <p className="mb-1.5 text-[11px] text-subtle">Colours for size {s} (optional)</p>
                        <ChipSelect options={colorOptions.map((c) => ({ label: c.name, value: c.name, color: c.hex }))} value={chosen.map((c) => c.name)} onChange={(names) => setSizeColors(s, names)} />
                        {chosen.length > 0 && (
                          <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2">
                            {chosen.map((c) => (
                              <StockInput key={c.name} label={c.name} swatch={c.hex} value={row[c.name] ?? 0} onChange={(n) => setVariantQty(s, c.name, n)} />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* When no sizes are picked, colours can still be picked optionally with colour-wise stock. */}
              {activeSizes.length === 0 && (
                <Field label="Available colours — optional" hint="Optional. Pick colours to track stock by colour without sizes.">
                  <ChipSelect
                    options={colorOptions.map((c) => ({ label: c.name, value: c.name, color: c.hex }))}
                    value={standaloneColors}
                    onChange={setStandaloneColors}
                  />
                  {standaloneColors.length > 0 && (
                    <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2">
                      {colorOptions
                        .filter((c) => standaloneColors.includes(c.name))
                        .map((c) => (
                          <StockInput
                            key={c.name}
                            label={c.name}
                            swatch={c.hex}
                            value={colorOnlyStock[c.name] ?? 0}
                            onChange={(n) => setColorOnlyStock((m) => ({ ...m, [c.name]: n }))}
                          />
                        ))}
                    </div>
                  )}
                </Field>
              )}

              <Field label="New colour" hint="Add a colour that isn't in the list. It can then be picked above.">
                {/* <ChipSelect options={colorOptions.map((c) => ({ label: c.name, value: c.name, color: c.hex }))} value={colors} onChange={setColors} /> */}
                {/* Add your own colour: colour swatch (click = colour picker dialog) + hex code + name */}
                <div className="mt-3 flex flex-wrap items-start gap-2">
                  {/* Was a small swatch only:
                  <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-bg/40 px-2" title="Pick the colour">
                    <input type="color" value={newColor.hex} onChange={(e) => setNewColor((n) => ({ ...n, hex: e.target.value }))} className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0" aria-label="New colour shade" />
                  </label>
                  */}
                  <div className="flex h-9 items-center gap-2 rounded-lg border border-line bg-bg/40 pl-1 pr-2 focus-within:border-accent/50">
                    {/* Was the browser's own colour input (looks different / does not open the same way on phones):
                    <label className="relative h-7 w-9 shrink-0 cursor-pointer overflow-hidden rounded-md border border-line" style={{ background: newColor.hex }} title="Click to open the colour picker">
                      <input type="color" value={newColor.hex} onChange={(e) => { const hex = e.target.value.toUpperCase(); setNewColor((n) => ({ ...n, hex })); setHexText(hex); }} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="New colour shade" />
                    </label>
                    */}
                    {/* Same picker on computers and phones: colour square, hue strip, hex code, eyedropper */}
                    <ColorPicker
                      value={newColor.hex}
                      label="New colour shade"
                      onChange={(hex) => {
                        setNewColor((n) => ({ ...n, hex }));
                        setHexText(hex);
                      }}
                      className="shrink-0"
                    />
                    <input
                      value={hexText}
                      onChange={(e) => {
                        let v = e.target.value.trim().toUpperCase();
                        if (v && !v.startsWith("#")) v = `#${v}`;
                        v = v.slice(0, 7);
                        setHexText(v);
                        if (/^#[0-9A-F]{6}$/.test(v)) setNewColor((n) => ({ ...n, hex: v }));
                        else if (/^#[0-9A-F]{3}$/.test(v)) setNewColor((n) => ({ ...n, hex: `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}` }));
                      }}
                      onBlur={() => setHexText(newColor.hex)}
                      spellCheck={false}
                      maxLength={7}
                      placeholder="#000000"
                      aria-label="New colour code"
                      className="h-7 w-[5.5rem] bg-transparent font-mono text-sm uppercase text-fg focus:outline-none"
                    />
                  </div>
                  <div className="min-w-0 flex-1 basis-40 sm:max-w-56" /* basis-40: wraps to its own line on phones instead of being squeezed */>
                    <Input
                      value={newColor.name}
                      onChange={(e) => {
                        setNewColor((n) => ({ ...n, name: e.target.value }));
                        setNewColorError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addColor();
                        }
                      }}
                      placeholder="New colour, e.g. Olive"
                      aria-label="New colour name"
                      className="h-9"
                      error={!!newColorError && !newColorError.includes("selected") && !newColorError.includes("already")}
                    />
                  </div>
                  <Button type="button" variant="secondary" size="sm" className="h-9" icon={<Plus className="h-3.5 w-3.5" />} onClick={addColor}>
                    Add colour
                  </Button>
                  {newColorError && <p className={cn("basis-full text-xs", newColorError.includes("selected") || newColorError.includes("already") ? "text-muted" : "text-danger")}>{newColorError}</p>}
                </div>
              </Field>
              {/* Was a separate colour-wise stock list (now each size has its own colours above):
              {colors.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-xs font-medium tracking-wide text-muted">Color-wise stock</p>
                    (Was only a warning, saving was still allowed:
                    {colorTotal !== totalStock && (
                      <p className="text-[11px] text-warning">
                        Color total ({colorTotal}) differs from size total ({totalStock})
                      </p>
                    )})
                    {extraErrors.colorStock && (
                      <p className={cn("text-[11px]", showExtra ? "font-medium text-danger" : "text-warning")}>{extraErrors.colorStock}</p>
                    )}
                  </div>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2" (was grid-cols-2 sm:grid-cols-4: inputs too narrow on small laptops)>
                    {colorOptions.filter((c) => colors.includes(c.name)).map((c) => (
                      <StockInput key={c.name} label={c.name} swatch={c.hex} value={colorStock[c.name] ?? 0} onChange={(n) => setColorStock((m) => ({ ...m, [c.name]: n }))} />
                    ))}
                  </div>
                </div>
              )}
              */}
            </CardBody>
          </Card>
        </div>

        {/* ============ Side column ============ */}
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="relative aspect-[4/3] border-b border-line bg-bg">
              <Img src={thumbnail || images[0]} alt="Thumbnail preview" className="h-full w-full" />
              {/* Phase 1: drafts removed, so no Published / Draft badge.
              <span className="absolute left-3 top-3">
                <Badge tone={status === "published" ? "success" : "neutral"} dot>
                  {status === "published" ? "Published" : "Draft"}
                </Badge>
              </span>
              */}
            </div>
            <CardBody className="space-y-1">
              <p className="truncate text-sm font-semibold text-fg">{nameValue || "Untitled product"}</p>
              <p className="text-xs text-subtle">{skuValue || "No SKU"}</p>
              <div className="flex items-baseline gap-2 pt-1">
                <span className="text-lg font-semibold text-fg">{fmt(selling)}</span>
                {/* Discount removed, so no struck-through price or "% off" in the preview.
                {savings > 0 && <span className="text-xs text-subtle line-through">{fmt(price)}</span>}
                {savings > 0 && <span className="text-xs font-medium text-accent">{savings.toFixed(0)}% off</span>}
                */}
              </div>
            </CardBody>
          </Card>

          {/* Phase 1: Product status (publish / draft and merchandising flags) is hidden (code kept).
          <Card>
            <CardHeader icon={<Tag />} title="Product status" description="Visibility and merchandising flags." />
            <CardBody className="space-y-4">
              <Field label="Publish status" htmlFor="status">
                <Select
                  id="status"
                  options={[
                    { label: "Draft (hidden)", value: "draft" },
                    { label: "Published (live)", value: "published" },
                  ]}
                  {...register("status")}
                />
              </Field>
              <div className="space-y-4 border-t border-line pt-4">
                <Switch checked={active} onChange={(v) => setValue("active", v, { shouldDirty: true })} label="Active" description="Inactive products are hidden everywhere." />
                <Switch checked={featured} onChange={(v) => setValue("featured", v, { shouldDirty: true })} label="Featured" description="Show in featured sections." />
                <Switch checked={newArrival} onChange={(v) => setValue("newArrival", v, { shouldDirty: true })} label="New arrival" description="Display a “New” badge." />
                <Switch checked={bestSeller} onChange={(v) => setValue("bestSeller", v, { shouldDirty: true })} label="Best seller" description="Highlight as a best seller." />
              </div>
            </CardBody>
          </Card>
          */}

          {/* Attributes card removed: only Gender is kept, moved under Category in Basic information.
          <Card>
            <CardHeader icon={<SlidersHorizontal />} title="Attributes" description="Used for storefront filters." />
            <CardBody className="space-y-4">
              <Field label="Material" htmlFor="material" error={errors.material?.message} required>
                <Select id="material" placeholder="Select material" error={!!errors.material} options={MATERIALS.map((m) => ({ label: m, value: m }))} {...register("material")} />
              </Field>
              <Field label="Gender" htmlFor="gender" error={errors.gender?.message} required>
                <Select
                  id="gender"
                  error={!!errors.gender}
                  options={GENDERS.map((g) => ({ label: g, value: g }))}
                  {...register("gender", {
                    onChange: (e) => {
                      const next = sizeOptionsFor(e.target.value as Gender);
                      setSizes((cur) => cur.filter((s) => next.includes(s)));
                    },
                  })}
                />
              </Field>
              <Field label="Shoe type" htmlFor="shoeType" error={errors.shoeType?.message} required>
                <Select id="shoeType" placeholder="Select type" error={!!errors.shoeType} options={SHOE_TYPES.map((t) => ({ label: t, value: t }))} {...register("shoeType")} />
              </Field>
            </CardBody>
          </Card>
          */}
        </div>
      </div>

      {/* Sticky save bar */}
      <div className="sticky bottom-0 z-20 -mx-4 mt-6 border-t border-line bg-bg/85 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={cn("text-xs", Object.keys(errors).length || (showExtra && hasExtraErrors) ? "text-danger" : "text-subtle")}>
            {Object.keys(errors).length || (showExtra && hasExtraErrors)
              ? "Some fields need your attention."
              : isEdit
                ? "Changes are saved to the store database." /* was "Changes are saved to this browser (LocalStorage)." */
                : "Fill in the details and create your product."}
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={cancel}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting} icon={<Save className="h-4 w-4" />}>
              {isEdit ? "Save changes" : "Create product"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

function PriceStat({ label, value, accent, tone }: { label: string; value: string; accent?: boolean; tone?: "success" | "danger" }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wider text-subtle">{label}</p>
      <p className={cn("mt-1 text-base font-semibold tabular-nums", accent ? "text-accent" : tone === "success" ? "text-success" : tone === "danger" ? "text-danger" : "text-fg")}>{value}</p>
    </div>
  );
}

function StockInput({ label, value, onChange, swatch }: { label: string; value: number; onChange: (n: number) => void; swatch?: string }) {
  return (
    <label className="flex items-center gap-2 rounded-xl border border-line bg-bg/40 px-2.5 py-1.5 focus-within:border-accent/50">
      {swatch && <span className="h-3 w-3 shrink-0 rounded-full border border-white/20" style={{ background: swatch }} />}
      <span className="min-w-6 max-w-[55%] truncate text-xs font-medium text-muted" title={label}>{label}</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={value === 0 ? "" : String(value)}
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, "");
          onChange(d ? Number(d) : 0);
        }}
        className="h-7 w-full min-w-[5ch] flex-1 bg-transparent text-right text-sm tabular-nums text-fg placeholder:text-subtle focus:outline-none"
        aria-label={`Stock for ${label}`}
      />
    </label>
  );
}
