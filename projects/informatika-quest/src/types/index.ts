export type TaskId = 'algorithm' | 'code' | 'cyber' | 'data'
export interface Student { id:string; fullName:string; className:string; avatar:string|null; xp:number; streak:number }
export interface Question { id:string; prompt:string; code?:string; options:string[]; answer:number }
export interface QuestTask { id:TaskId; title:string; topic:string; description:string; icon:string; color:string; questions:Question[] }
export interface TaskResult { taskId:TaskId; score:number; correct:number; incorrect:number; completedAt:string }
export interface Badge { taskId:TaskId; name:string; description:string; icon:string; color:string }
export interface Reflection { mood:string; clarity:number; rating:number; comment:string; createdAt:string }
export interface GameResult { gameId:string; xp:number; playedAt:string }
export interface AppState {
  student: Student; results: Partial<Record<TaskId, TaskResult>>; reflections: Reflection[]; gameResults: GameResult[];
  theme:'light'|'dark'; sound:boolean; dailyDone:boolean; dailyDate:string; hydrated:boolean;
  setHydrated:(value:boolean)=>void; updateProfile:(data:Partial<Student>)=>void; completeTask:(result:TaskResult)=>void;
  addGameXP:(gameId:string)=>boolean; submitReflection:(r:Omit<Reflection,'createdAt'>)=>void;
  completeDaily:()=>void; toggleTheme:()=>void; toggleSound:()=>void; resetDemo:()=>void;
}
