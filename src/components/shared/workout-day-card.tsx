"use client";

import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import dynamic from "next/dynamic";
import { CARD_ACTIONS_CLASS } from "@/components/shared/card-actions";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
// Diálogos de montagem: só aparecem nas telas de edição. Carregados à parte, não pesam no treino do dia.
const AddExerciseDialog = dynamic(() =>
  import("@/components/shared/add-exercise-dialog").then((m) => m.AddExerciseDialog)
);
const EditWorkoutDayDialog = dynamic(() =>
  import("@/components/shared/edit-workout-day-dialog").then((m) => m.EditWorkoutDayDialog)
);
import { ExerciseCard, type ExerciseWithLogs } from "@/components/shared/exercise-card";
import { deleteWorkoutDay } from "@/lib/actions/workouts";
import { currentExerciseId } from "@/lib/today";

export type WorkoutDayWithExercises = {
  id: string;
  name: string;
  exercises: ExerciseWithLogs[];
};

export function WorkoutDayCard({
  day,
  studentId,
  editable,
  canLog,
  today,
}: {
  day: WorkoutDayWithExercises;
  studentId: string;
  editable: boolean;
  canLog?: boolean;
  today?: string;
}) {
  // Só no treino do dia (quem registra, sem edição): destaca o exercício da vez.
  const currentId = today && !editable && (canLog ?? true) ? currentExerciseId(day.exercises, today) : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{day.name}</CardTitle>
        {editable && (
          <CardAction className={CARD_ACTIONS_CLASS}>
            <AddExerciseDialog studentId={studentId} workoutDayId={day.id} />
            <EditWorkoutDayDialog studentId={studentId} workoutDayId={day.id} name={day.name} />
            <ConfirmDeleteButton
              confirmMessage={`Excluir o dia de treino "${day.name}" e todos os seus exercícios? Esta ação não pode ser desfeita.`}
              action={() => deleteWorkoutDay(studentId, day.id)}
            />
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {day.exercises.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum exercício cadastrado ainda.</p>
        ) : (
          day.exercises.map((exercise) => (
            <ExerciseCard
              key={exercise.id}
              exercise={exercise}
              studentId={studentId}
              editable={editable}
              canLog={canLog}
              today={today}
              current={exercise.id === currentId}
            />
          ))
        )}
      </CardContent>
    </Card>
  );
}
