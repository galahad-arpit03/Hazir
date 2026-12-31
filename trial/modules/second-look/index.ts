import { requireOptionalNativeModule } from 'expo';

type SecondLook = {
  schedule(task: string, at: number): Promise<void>;
  cancel(task: string): Promise<void>;
  hold(): Promise<string | null>;
  release(): Promise<void>;
  bootCount(): number;
};

/** Android only; null elsewhere. */
export default requireOptionalNativeModule<SecondLook>('SecondLook');
