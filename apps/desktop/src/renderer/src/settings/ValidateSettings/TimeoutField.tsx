import { useState } from 'react';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from '@/components/ui/input-group';
import {
  TIMEOUT_MAX_SECONDS,
  validateSettingsSchema,
  type TimeoutSetting,
} from '../../../../shared/ipc-contract';

/**
 * One timeout, in whole seconds. What is typed is kept as typed, and handed on only once it is
 * a value the main process accepts; until then the field says what it takes.
 */
export function TimeoutField({
  setting,
  label,
  description,
  value,
  onChange,
}: {
  setting: TimeoutSetting;
  label: string;
  description: string;
  value: number;
  onChange: (seconds: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const parse = (typed: string) =>
    validateSettingsSchema.shape[setting].safeParse(Number(typed));
  const valid = parse(text).success;
  const id = `settings-${setting}`;
  return (
    <Field orientation="horizontal" data-invalid={!valid}>
      <FieldContent>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <FieldDescription>{description}</FieldDescription>
        {!valid && (
          <FieldError>
            Whole seconds from 1 to {TIMEOUT_MAX_SECONDS[setting]}.
          </FieldError>
        )}
      </FieldContent>
      <InputGroup className="w-32">
        <InputGroupInput
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          max={TIMEOUT_MAX_SECONDS[setting]}
          step={1}
          value={text}
          aria-invalid={!valid}
          onChange={(event) => {
            const next = event.target.value;
            setText(next);
            const parsed = parse(next);
            if (parsed.success) onChange(parsed.data);
          }}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupText>s</InputGroupText>
        </InputGroupAddon>
      </InputGroup>
    </Field>
  );
}
