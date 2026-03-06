import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({ providedIn: 'root' })
export class RecipeService {
  private readonly apiUrl = '/api/recipes';

  constructor(private http: HttpClient) {}

  // TODO: implement service methods
}
