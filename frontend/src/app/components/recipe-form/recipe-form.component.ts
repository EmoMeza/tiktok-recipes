import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RecipeService } from '../../services/recipe.service';
import { Recipe } from '../../models/recipe.model';

@Component({
  selector: 'app-recipe-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './recipe-form.component.html',
})
export class RecipeFormComponent {
  url: string = '';
  loading: boolean = false;

  @Output() submitted = new EventEmitter<Recipe>();

  constructor(private recipeService: RecipeService) { }

  onSubmit() {
    if (!this.url) {
      return;
    }
    this.loading = true;
    this.recipeService.submitUrl(this.url).subscribe({
      next: (recipe) => {
        this.submitted.emit(recipe);
        this.url = '';
        this.loading = false;
      },
      error: (err) => {
        console.error(err);
        this.loading = false;
      }
    })
  }
}
