import { useEffect, useRef } from 'react';
import { FormField } from '../../shared/forms/FormControls';

export function ImageUploadField({ image, onChange, required, existingUrl, accept="image/jpeg,image/png,image/gif",label }: {
  image: File | null; onChange: (image: File | null) => void; required: boolean; existingUrl?: string | null; accept?:string;label?:string;
}) {
  const preview = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const element = preview.current;
    if (!image || !element) return;
    const url = URL.createObjectURL(image);
    element.src = url;
    return () => { element.removeAttribute('src'); URL.revokeObjectURL(url); };
  }, [image]);
  const safeUrl = existingUrl && (/^\/api\/system-media\/(?:banner|coupon)\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:jpg|png|gif)$/.test(existingUrl) ||
    /^\/api\/delivery-boxes\/types\/image\?ref=uploads%2Fdelivery_box%2Ftype-[0-9a-f-]{36}\.(?:jpg|png|webp)$/.test(existingUrl))
    ? existingUrl : undefined;
  return <div>
    <FormField label={label??(required ? 'Imagen' : 'Reemplazar imagen (opcional)')}>
      <input type="file" accept={accept} required={required}
        onChange={event => onChange(event.target.files?.[0] ?? null)} />
    </FormField>
    {image && <img ref={preview} alt="Vista previa de la imagen seleccionada"
      style={{ maxWidth: '100%', maxHeight: 180, objectFit: 'contain' }} />}
    {!image && safeUrl && <img src={safeUrl} alt="Imagen actual"
      style={{ maxWidth: '100%', maxHeight: 180, objectFit: 'contain' }} />}
  </div>;
}
