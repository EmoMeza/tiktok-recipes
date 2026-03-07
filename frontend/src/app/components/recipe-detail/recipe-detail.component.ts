import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { RecipeService } from '../../services/recipe.service';
import { Recipe } from '../../models/recipe.model';

@Component({
  selector: 'app-recipe-detail',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './recipe-detail.component.html',
})
export class RecipeDetailComponent implements OnInit, OnDestroy {
  recipe: Recipe | null = null;
  private intervalId: any;

  constructor(
    private route: ActivatedRoute,
    private recipeService: RecipeService,
  ) {}

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id')!;
    this.load(id);
  }

  private load(id: string) {
    this.recipeService.getById(id).subscribe(recipe => {
      this.recipe = recipe;
      if (recipe.status === 'pending' || recipe.status === 'processing') {
        this.intervalId = setInterval(() => this.load(id), 3000);
      } else {
        clearInterval(this.intervalId);
      }
    });
  }

  ngOnDestroy() {
    clearInterval(this.intervalId);
  }
}
