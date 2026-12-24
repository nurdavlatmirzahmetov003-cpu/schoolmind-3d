using UnityEngine;
using System.Collections.Generic;
public static class LegacyBinaryIslands {
 public static bool[,] GenerateMaze(int seed){
  const int n=15;var cells=new bool[n,n];for(int y=0;y<n;y++)for(int x=0;x<n;x++)cells[x,y]=true;
  var rng=new System.Random(seed);var stack=new Stack<Vector2Int>();stack.Push(new Vector2Int(1,1));cells[1,1]=false;
  var dirs=new[]{Vector2Int.right,Vector2Int.up,Vector2Int.left,Vector2Int.down};
  while(stack.Count>0){var p=stack.Peek();var options=new List<Vector2Int>();foreach(var d in dirs){var q=p+d*2;if(q.x>0&&q.x<n-1&&q.y>0&&q.y<n-1&&cells[q.x,q.y])options.Add(d);}if(options.Count==0){stack.Pop();continue;}var step=options[rng.Next(options.Count)];var next=p+step*2;cells[p.x+step.x,p.y+step.y]=false;cells[next.x,next.y]=false;stack.Push(next);}return cells;
 }
 public static List<Vector2Int> FindPath(bool[,] maze,Vector2Int start,Vector2Int end){
  int n=maze.GetLength(0);var queue=new Queue<Vector2Int>();var previous=new Dictionary<Vector2Int,Vector2Int>();queue.Enqueue(start);previous[start]=start;
  while(queue.Count>0){var p=queue.Dequeue();if(p==end)break;foreach(var d in new[]{Vector2Int.right,Vector2Int.up,Vector2Int.left,Vector2Int.down}){var q=p+d;if(q.x<0||q.y<0||q.x>=n||q.y>=n||maze[q.x,q.y]||previous.ContainsKey(q))continue;previous[q]=p;queue.Enqueue(q);}}
  var path=new List<Vector2Int>();if(!previous.ContainsKey(end))return path;var at=end;while(at!=start){path.Add(at);at=previous[at];}path.Reverse();return path;
 }
}
