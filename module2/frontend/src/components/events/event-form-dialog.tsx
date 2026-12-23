'use client';

import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { toLocalInputValue, useEventLabels } from '@/components/events/event-format';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { apiFetch, resolveErrorKey } from '@/lib/api/client';
import { eventFormSchema } from '@/lib/validations/event.schema';
import type { EventCategoryDTO, EventDTO } from '@/types/event';

interface EventFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingEvent: EventDTO | null;
  categories: EventCategoryDTO[];
  onSuccess: () => void;
}

type FormValues = {
  title: string;
  description: string;
  semester: string;
  location: string;
  categoryId: string;
  startTime: string;
  endTime: string;
  maxParticipants: string;
};

const EMPTY_VALUES: FormValues = {
  title: '',
  description: '',
  semester: '',
  location: '',
  categoryId: '',
  startTime: '',
  endTime: '',
  maxParticipants: '',
};

export function EventFormDialog({
  open,
  onOpenChange,
  editingEvent,
  categories,
  onSuccess,
}: EventFormDialogProps) {
  const t = useTranslations();
  const { categoryName } = useEventLabels();
  const isEditing = Boolean(editingEvent);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ defaultValues: EMPTY_VALUES });

  useEffect(() => {
    if (!open) return;
    if (editingEvent) {
      reset({
        title: editingEvent.title,
        description: editingEvent.description ?? '',
        semester: editingEvent.semester,
        location: editingEvent.location ?? '',
        categoryId: editingEvent.category.id,
        startTime: toLocalInputValue(editingEvent.startTime),
        endTime: toLocalInputValue(editingEvent.endTime),
        maxParticipants:
          editingEvent.maxParticipants === null ? '' : String(editingEvent.maxParticipants),
      });
    } else {
      reset({ ...EMPTY_VALUES, categoryId: categories[0]?.id ?? '' });
    }
  }, [open, editingEvent, categories, reset]);

  async function onSubmit(values: FormValues) {
    const parsed = eventFormSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof FormValues | undefined;
        if (field) setError(field, { message: issue.message });
      }
      return;
    }

    const data = parsed.data;
    const payload = {
      title: data.title,
      description: data.description || null,
      semester: data.semester,
      location: data.location || null,
      categoryId: data.categoryId,
      startTime: new Date(data.startTime).toISOString(),
      endTime: new Date(data.endTime).toISOString(),
      maxParticipants: data.maxParticipants === '' ? null : Number(data.maxParticipants),
    };

    try {
      if (editingEvent) {
        await apiFetch<EventDTO>(`/api/events/${editingEvent.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        toast.success(t('events.updateSuccess'));
      } else {
        await apiFetch<EventDTO>('/api/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        toast.success(t('events.createSuccess'));
      }
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast.error(t(resolveErrorKey(err)));
    }
  }

  const fieldError = (name: keyof FormValues) =>
    errors[name]?.message ? (
      <p className="text-xs text-destructive">{t(errors[name]?.message as string)}</p>
    ) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEditing ? t('events.editEvent') : t('events.createEvent')}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="event-title">{t('events.formTitle')} *</Label>
              <Input id="event-title" aria-invalid={Boolean(errors.title)} {...register('title')} />
              {fieldError('title')}
            </div>

            <div className="space-y-1.5">
              <Label>{t('events.formCategory')} *</Label>
              <Controller
                name="categoryId"
                control={control}
                render={({ field }) => {
                  const active = categories.find((c) => c.id === field.value);
                  return (
                    <Select
                      value={field.value}
                      onValueChange={(val: string | null) => {
                        if (val !== null) field.onChange(val);
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{active ? categoryName(active.code, active.name) : t('events.selectCategory')}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {categoryName(c.code, c.name)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  );
                }}
              />
              {fieldError('categoryId')}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="event-semester">{t('events.formSemester')} *</Label>
              <Input
                id="event-semester"
                placeholder="2026-1"
                aria-invalid={Boolean(errors.semester)}
                {...register('semester')}
              />
              {fieldError('semester') ?? (
                <p className="text-[11px] text-muted-foreground">{t('events.semesterHint')}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="event-start">{t('events.formStartTime')} *</Label>
              <Input
                id="event-start"
                type="datetime-local"
                aria-invalid={Boolean(errors.startTime)}
                {...register('startTime')}
              />
              {fieldError('startTime')}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="event-end">{t('events.formEndTime')} *</Label>
              <Input
                id="event-end"
                type="datetime-local"
                aria-invalid={Boolean(errors.endTime)}
                {...register('endTime')}
              />
              {fieldError('endTime')}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="event-location">{t('events.formLocation')}</Label>
              <Input id="event-location" {...register('location')} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="event-max">{t('events.formMaxParticipants')}</Label>
              <Input
                id="event-max"
                type="number"
                min={1}
                aria-invalid={Boolean(errors.maxParticipants)}
                {...register('maxParticipants')}
              />
              {fieldError('maxParticipants') ?? (
                <p className="text-[11px] text-muted-foreground">{t('events.maxParticipantsHint')}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="event-description">{t('events.formDescription')}</Label>
              <textarea
                id="event-description"
                rows={3}
                className="w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
                {...register('description')}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="cursor-pointer"
              onClick={() => onOpenChange(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting} className="cursor-pointer">
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              <span>{isSubmitting ? t('common.saving') : t('common.save')}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
