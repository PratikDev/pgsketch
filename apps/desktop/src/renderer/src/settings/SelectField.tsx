import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface SelectFieldProps<T extends string | number> {
  id: string;
  label: string;
  description: string;
  options: readonly T[];
  labelOf: (option: T) => string;
  value: T;
  onChange: (value: T) => void;
}

/** A setting picked from a list: its label and description, with the list beside them. */
export function SelectField<T extends string | number>({
  id,
  label,
  description,
  options,
  labelOf,
  value,
  onChange,
}: SelectFieldProps<T>) {
  return (
    <Field orientation="horizontal">
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <FieldDescription>{description}</FieldDescription>
      </FieldContent>
      <Select
        value={String(value)}
        onValueChange={(picked) => {
          // a Select's values are strings: the option is found by its own
          const option = options.find((o) => String(o) === picked);
          if (option !== undefined) onChange(option);
        }}
      >
        <SelectTrigger id={id} className="w-32">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={String(o)}>
              {labelOf(o)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
