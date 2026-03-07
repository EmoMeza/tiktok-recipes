import { Component, ViewChild } from '@angular/core';
import { RecipeFormComponent } from '../../components/recipe-form/recipe-form.component';
import { RecipeListComponent } from '../../components/recipe-list/recipe-list.component';
import { Recipe } from '../../models/recipe.model';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RecipeFormComponent, RecipeListComponent],
  templateUrl: './home.component.html',
})
export class HomeComponent {
  @ViewChild(RecipeListComponent) list!: RecipeListComponent;

  onSubmitted(recipe: Recipe) {
    this.list.loadRecipes();
  }
}
