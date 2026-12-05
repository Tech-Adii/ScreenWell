let chime: HTMLAudioElement | undefined;

export function playReminderSound(): Promise<void> {
  chime ??= new Audio('screenwell://app/chime.wav');
  chime.currentTime = 0;
  return chime.play();
}
