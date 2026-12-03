'use client';

import { ValidatedLabel } from '@/modules/shared-ui/validated-label';

const fields = [
  { key: 'documentNumber', label: 'Número de documento', max: 40 },
  { key: 'address', label: 'Domicilio', max: 240, autoComplete: 'street-address' },
  { key: 'nationality', label: 'Nacionalidad', max: 100 },
  { key: 'province', label: 'Provincia', max: 100, autoComplete: 'address-level1' },
  { key: 'country', label: 'País', max: 100, autoComplete: 'country-name' },
];
export function GuestProfileFields({
  value,
  onChange,
  required = true,
}: {
  value: Readonly<Record<string, string | undefined>>;
  onChange: (field: string, value: string) => void;
  required?: boolean;
}) {
  return (
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">
      <ValidatedLabel className="public-form-label min-w-0">
        Tipo de documento
        <select
          required={required}
          value={value.documentType ?? ''}
          onChange={(event) => onChange('documentType', event.target.value)}
        >
          <option value="">Seleccioná el tipo</option>
          <option value="DNI">DNI</option>
          <option value="OTHER">Otro documento</option>
          <option value="PASSPORT">Pasaporte</option>
        </select>
      </ValidatedLabel>
      {fields.map((field) => (
        <ValidatedLabel key={field.key} className="public-form-label min-w-0">
          {field.label}
          <input
            required={required}
            maxLength={field.max}
            autoComplete={field.autoComplete}
            value={value[field.key] ?? ''}
            onChange={(event) => onChange(field.key, event.target.value)}
          />
        </ValidatedLabel>
      ))}
    </div>
  );
}
